import type { GameEvent } from '$lib/game/events';
import type { ExplorerState, GameState, MappedHex, RollRecord } from '$lib/game/state';
import type { SeatId } from '$lib/tabletop/seats';
import type { Roll } from '$features/map/generate';
import { BOARD, hexAt, isLand, type Terrain } from '$features/map/manifest';
import { generateTerrain, lostCheck, terrainLookup, terrainName } from '$features/map/generate';
import { DIRECTIONS, directionTo, neighbour, neighbours, opposite, type Direction, type HexId } from '$features/map/hex';
import { answersOf, provisionalTerrain, steppingInto } from '$features/map/reveal';
import { basins, spilling } from '$features/map/drainage';
import { DESERT_RIVERS_FROM, PEAK_POINTS, printedCourse, recordStanding, resolveWater, riverDirection, isWater, type HexKnowledge, type RiverCourse } from '$features/map/rivers';
import { RIVERS } from '$features/map/manifest';
import { currentExplorer, replaceExplorer } from '$features/turn/reducer';
import { budgetFor, canEnter, coastal, modeFor, overload, type Mode, type MovementBudget } from './movement';
import { DiceNeeded, count, d6, type RngState } from '$lib/game/random';
import { readOf, tagRolls } from '$lib/game/sources';
import { isCataract } from '$features/map/manifest';
import { discoverNatives } from '$features/natives/discovery';
import { sickCarried } from '$features/rations/rations';
import { completeTransit, portAt } from '$features/scoring/transits';
import { alive, holderOf, members, moverOf, partyOf } from '$features/expedition/party';

/** The hex an explorer stands on, if on the board. */
export function standingHex(e: ExplorerState): HexId | null {
  if (e.location.kind === 'port') return BOARD.ports[e.location.port].hex;
  if (e.location.kind === 'hex' || e.location.kind === 'captive') return e.location.hex;
  return null;
}

/** Terrain as the table knows it: generated in play, else pre-printed, else unknown. */
export function terrainOf(state: GameState, id: HexId): Terrain | null {
  return state.map[id]?.terrain ?? hexAt(id)?.terrain ?? null;
}

/** A hex is unknown to an explorer unless pre-printed, published, or passed through by him (rules §6). */
export function unknownTo(state: GameState, e: ExplorerState, id: HexId): boolean {
  return hexAt(id)?.terrain == null && !state.map[id]?.publishedBy && !e.known.includes(id);
}

/** The hex's oasis is known to this explorer: he found it, or the hex is published (rules §7.4). */
export function oasisKnownTo(m: MappedHex | undefined, seat: string): boolean {
  return !!m && m.oasis && (m.publishedBy !== null || m.oasisKnownTo.includes(seat as SeatId));
}

/** The river course through a hex as the table knows it: generated, else pre-printed. */
export function courseAt(state: GameState, id: HexId): RiverCourse | null {
  const m = state.map[id];
  if (m) return m.river;
  return printedCourse(id);
}

/** A pre-printed river end still waiting for the hex it continues into (rules §7.4, drainage). */
function needsContinuation(state: GameState, id: HexId): boolean {
  const end = RIVERS.some((r) => r.path.at(-1) === id && !r.continuesOffMap);
  if (!end) return false;
  return !neighbours(id).some((n) => {
    const d = directionTo(n, id);
    return d !== null && state.map[n]?.river?.out === d;
  });
}

export function knowledgeOf(state: GameState): (id: HexId) => HexKnowledge | null {
  // The Drainage Basin Rule (drainage.ts): which numbered river each hex is connected to and how far it is drained,
  // the water a river must be carried on from, and the water a river must flow on out of.
  const numbered = basins(state.map);
  const spills = spilling(state.map, numbered);
  const basinOf = (id: HexId) => {
    const b = numbered.find((x) => x.hexes.has(id));
    return b ? { name: b.name, need: b.need, have: b.have, has: (h: HexId) => b.hexes.has(h) } : null;
  };
  const forced = (id: HexId) => numbered.some((b) => b.forcing.has(id));
  return (id) => {
    if (!isLand(id)) return null;
    const m = state.map[id];
    if (m) return { terrain: m.terrain, mapped: true, river: m.river, needsContinuation: forced(id), basin: basinOf(id), spills: spills.has(id) };
    const printed = hexAt(id)!.terrain;
    if (printed) return { terrain: printed, mapped: true, river: printedCourse(id), needsContinuation: needsContinuation(state, id) || forced(id), basin: basinOf(id), spills: false };
    return { terrain: null, mapped: false, river: null, needsContinuation: false };
  };
}

/**
 * The river already known in the hex a step is held in for dice (PROMPTS.md, prompt 100): the ways it is known to
 * leave and arrive by its neighbours (a river beside it that comes from this hex or runs into it, a printed river's
 * end, water the Drainage Basin Rule carries it on from) and by the river dice answered so far. Drawn at once, before
 * its branches and its cataract are rolled. Null when no river is known yet, or the hex is turning out to be water.
 */
export function riverKnownSoFar(state: GameState): { hex: HexId; in: Direction[]; out: Direction[] } | null {
  const held = state.awaiting;
  const hex = steppingInto(held);
  if (!hex || state.map[hex]) return null;
  if (isWater(provisionalTerrain(held)?.terrain ?? null)) return null;
  const know = knowledgeOf(state);
  const ins: Direction[] = [];
  const outs: Direction[] = [];
  let lakeOut = false;
  let lakeIn = false;
  for (const d of DIRECTIONS) {
    const n = neighbour(hex, d);
    const k = isLand(n) ? know(n) : null;
    if (!k) continue;
    const back = opposite(d);
    const water = isWater(k.terrain);
    if (k.river?.in.includes(back)) outs.push(d);
    else if (k.needsContinuation && !(water && lakeOut)) { outs.push(d); lakeOut = lakeOut || water; }
    if (k.river?.out === back) ins.push(d);
    else if (k.spills && water && !lakeIn) { ins.push(d); lakeIn = true; }
  }
  // Several rivers leaving make the hex water: no course to draw.
  if (outs.length >= 2) return null;
  for (const a of answersOf(held)) {
    if (a.values.length !== 1 || /Not in direction|Nothing in direction|is mapped land/.test(a.result)) continue;
    const d = a.values[0] as Direction;
    if (a.prompt.startsWith('Where does the river come from?') && !ins.includes(d)) ins.push(d);
    else if ((a.prompt.startsWith('Where does the river flow on?') || a.prompt.startsWith('Which way does it flow?')) && !outs.includes(d)) outs.push(d);
  }
  return ins.length || outs.length ? { hex, in: ins, out: outs } : null;
}

/** The specialties still owed to the hex the explorer stands on (rules §9: a turn each for zoology and geology). */
export function researchPending(e: ExplorerState): ('zoology' | 'geology')[] {
  if (!e.research || e.location.kind !== 'hex' || e.location.hex !== e.research.hex) return [];
  return (['zoology', 'geology'] as const).filter((sp) => e.specialties.includes(sp) && !e.research!.done.includes(sp));
}

/** A mapped, unpublished desert hex without a river whose oasis this explorer has not found. */
export function oasisSearchable(m: MappedHex, seat: string): boolean {
  return m.terrain === 'desert' && !m.river && !m.publishedBy && !m.oasisKnownTo.includes(seat as SeatId);
}

/** What the water roll found, for the step's summary (prompt 89): a peak with its place, a river, a cataract, an oasis; nothing when nothing. */
export function waterBrief(w: { terrain: Terrain; river: RiverCourse | null; oasis: boolean; peakFeet: number | null }, peaks: readonly number[], rolled: Terrain): string {
  const parts: string[] = [];
  if (w.terrain !== rolled) parts.push(`${terrainName(w.terrain)} after all`);
  if (w.peakFeet) parts.push(`${recordStanding(w.peakFeet, peaks, 'peak', PEAK_POINTS).replace(/ so far.*$/, '').replace(/^a recorded peak.*$/, 'a recorded peak')} (${w.peakFeet.toLocaleString('en-US')} ft)`);
  if (w.river) parts.push(`${w.river.source ? 'a river source' : 'a river'}${w.river.cataract ? ' with a cataract' : ''}`);
  if (w.oasis) parts.push('an oasis');
  return parts.join('; ');
}

/**
 * One die: even finds the oasis, if the first explorer found one; the roll is made either way (rules §7.4). The line
 * says what an even roll does without saying whether there is one (prompt 56): that is the first explorer's secret.
 */
export function oasisSearch(rng: RngState, m: MappedHex, seat: string): { rng: RngState; hex: MappedHex; found: boolean; rolls: Roll[]; summary: string } {
  const r = d6(rng, 'water', { what: 'Any oasis? Roll a D6', hint: 'even finds one', label: 'Oasis?', seat, result: ([v]) => (m.oasis && v % 2 === 0 ? '=> The oasis is found' : '=> None found') });
  const found = m.oasis && r.value % 2 === 0;
  const summary = found ? `the oasis is found (${r.value} is even)` : `no oasis found (${r.value}; an even roll finds one, if there is one to find)`;
  return { rng: r.state, hex: found ? { ...m, oasisKnownTo: [...m.oasisKnownTo, seat as SeatId] } : m, found, rolls: [{ label: 'oasis', value: r.value }], summary };
}

export interface MoveTarget {
  hex: HexId;
  /** Unknown to this explorer: entering risks becoming lost. */
  unknown: boolean;
  mode: Mode;
  cost: number;
}

/** Canoes may go from `from` to `to`: along a river course, across a lake, along the coast, into swamp. */
export function waterLink(state: GameState, from: HexId, to: HexId): boolean {
  const d = directionTo(from, to);
  if (d === null) return false;
  const back = opposite(d);
  const a = courseAt(state, from), b = courseAt(state, to);
  if (a && (a.out === d || a.in.includes(d))) return true;
  if (b && (b.out === back || b.in.includes(back))) return true;
  const ta = terrainOf(state, from), tb = terrainOf(state, to);
  if (tb === 'lake' || ta === 'lake') return true;
  if (tb === 'swamp') return true;
  return coastal(from) && coastal(to);
}

function cataractAt(state: GameState, id: HexId): boolean {
  return state.map[id]?.river?.cataract ?? isCataract(id);
}

/** What a step from `from` to `to` would cost and by what mode, or why it is not allowed. */
function stepPlan(state: GameState, e: ExplorerState, from: HexId, to: HexId): { mode: Mode; cost: number; unknown: boolean; water: boolean } | string {
  const holder = holderOf(state, e); // a joint expedition's chart is its leader's (rules §13)
  const crew = members(state, e);
  const chart = holder.chart!;
  if (sickCarried(chart, holder.sick).halted) return 'the sick cannot all be carried: the expedition halts';
  if (crew.some((m) => researchPending(m).length)) return 'the naturalist must study this hex first';
  const water = waterLink(state, from, to);
  const specimens = crew.reduce((sum, m) => sum + m.specimens.zoology + m.specimens.geology, 0);
  const laden = { ...chart, food: chart.food + specimens }; // specimens weigh a ration each (rules §9)
  const mode: Mode = state.turn!.movement?.mode ?? modeFor(laden, water);
  // On foot the expedition carries what its bearers and animals can (prompt 43): more stays, or is cached or dismissed at the camp.
  if (mode === 'foot') {
    const over = overload(chart, holder.sick, specimens);
    if (over) return `cannot move overland: ${over.load} units to carry, the bearers, animals and explorer carry ${over.carry}; cache or dismiss at the camp first`;
  }
  const terrain = terrainOf(state, to);
  if (mode === 'canoe' && !water) return 'canoes must follow the water';
  if (terrain && !canEnter(mode, terrain, chart, to)) return `cannot enter ${terrain} ${mode === 'canoe' ? 'by canoe' : mode === 'mounted' ? 'mounted' : 'on foot'}`;
  if (mode === 'canoe' && cataractAt(state, to) && chart.bearers < 8) return 'fewer than eight bearers cannot portage the cataract';
  const budget = state.turn!.movement ?? budgetFor(mode, chart);
  const unknown = unknownTo(state, e, to);
  let cost = unknown ? budget.unknownCost : 1;
  if (mode === 'canoe' && terrain === 'swamp') cost *= 2;
  if (budget.halted) return 'the expedition is lost for this turn';
  if (budget.spent + cost > budget.points) return `no movement left for that hex (${budget.points - budget.spent} of ${budget.points} points, it costs ${cost})`;
  return { mode, cost, unknown, water };
}

/** Where the expedition may step now, with the mode and cost of each step. */
export function moveTargets(state: GameState, e: ExplorerState): MoveTarget[] {
  const from = standingHex(e);
  if (!from || e.location.kind === 'captive' || !holderOf(state, e).chart || !state.turn || state.turn.current !== e.seat || state.turn.phase !== 'act' || state.turn.moved) return [];
  const party = partyOf(state, e);
  if (party && moverOf(state, party) !== e.seat) return []; // the joint expedition moves on its last member's turn
  const out: MoveTarget[] = [];
  for (const hex of neighbours(from)) {
    if (!isLand(hex)) continue;
    const plan = stepPlan(state, e, from, hex);
    if (typeof plan === 'string') continue;
    out.push({ hex, unknown: plan.unknown, mode: plan.mode, cost: plan.cost });
  }
  return out;
}

function guideStatus(e: ExplorerState, from: HexId): 'home' | 'adjacent' | null {
  const homes = Object.entries(e.chart?.guideHomes ?? {}).filter(([, n]) => n > 0).map(([h]) => h as HexId);
  if (homes.includes(from)) return 'home';
  if (homes.some((h) => directionTo(from, h) !== null)) return 'adjacent';
  return null;
}

export function reduceExploration(state: GameState, event: GameEvent): GameState | string {
  switch (event.type) {
    case 'expedition/moved': {
      const { seat, path } = event.payload as { seat?: string; path?: unknown };
      if (state.ended) return 'the game is over';
      if (!state.turn) return 'game not started';
      if (seat !== state.turn.current) return `it is not ${seat}'s turn`;
      if (state.turn.phase === 'natives') return 'choose a policy towards the natives first';
      if (state.turn.phase !== 'act') return 'cannot move while discarding';
      const explorer = currentExplorer(state)!;
      const from = standingHex(explorer);
      if (explorer.location.kind === 'captive') return 'the explorer is held prisoner';
      if (!from) return 'the explorer is not in Africa';
      const party = partyOf(state, explorer);
      if (party && moverOf(state, party) !== explorer.seat) return 'the joint expedition moves on its last member\u2019s turn';
      const holder = holderOf(state, explorer);
      if (!holder.chart) return 'the expedition is not outfitted';
      if (!Array.isArray(path) || path.length !== 1 || typeof path[0] !== 'string') return 'expedition/moved needs a path of one hex';
      const target = path[0] as HexId;
      if (!isLand(target)) return `${target} is not on the board`;
      if (directionTo(from, target) === null) return `${target} is not adjacent to ${from}`;
      const plan = stepPlan(state, explorer, from, target);
      if (typeof plan === 'string') return plan;
      if (state.turn.moved) return 'the expedition cannot move again this turn'; // halted by a disaster, a stand, or the voyage home
      const { mode, cost } = plan;
      const chart = holder.chart;
      const crew = members(state, explorer); // a joint expedition moves as one (rules §13)
      const seats = crew.map((m) => m.seat);
      let movement: MovementBudget = state.turn.movement ?? budgetFor(mode, chart);

      let rng = state.rng!;
      const log: RollRecord[] = [];
      try {
      const finish = (st: GameState, mv: MovementBudget) => ({ ...st, rng, turn: { ...st.turn!, movement: mv, moved: mv.halted || mv.spent >= mv.points, log: [...st.turn!.log, ...log] } });
      const learn = (st: GameState) => crew.reduce((acc, m) => { const e = alive(acc, m.seat)!; return e.known.includes(target) ? acc : replaceExplorer(acc, { ...e, known: [...e.known, target] }); }, st);

      if (plan.unknown) {
        // One lost check for the whole expedition (rules §13), with the holder's guides.
        const river = riverDirection(courseAt(state, from), directionTo(from, target) as Direction);
        const check = lostCheck(rng, { from: terrainOf(state, from), river, guide: guideStatus(holder, from), ailing: false });
        rng = check.rng;
        const { result } = check;
        log.push({ kind: 'lost-check', seat: explorer.seat, hex: target, rolls: result.rolls, modifiers: result.modifiers, total: result.total, needed: result.needed, outcome: result.lost ? `lost: the expedition stays where it is and the turn ends` : 'not lost', lost: result.lost, ...(result.lost ? { op: `Lost on the way to ${target}`, brief: 'the turn ends' } : {}) }); // "not lost" after the die, in the player's words (prompt 65)
        if (result.lost) return finish(state, { ...movement, halted: true });
      }

      let map = state.map;
      let terrain = terrainOf(state, target);
      let newlyMapped = false;
      if (!terrain) {
        newlyMapped = true;
        const gen = generateTerrain(rng, target, terrainLookup(state.map));
        rng = gen.rng;
        terrain = gen.result.terrain;
        // The line tells how the terrain came about (prompt 56): the directions tried, the table, the composite die.
        log.push({ kind: 'terrain', seat: explorer.seat, hex: target, rolls: gen.result.rolls, outcome: `mapped ${terrain.replace(/-/g, ' ')}: ${gen.result.notes.join('; ')}`, op: `Explored ${target}`, brief: terrainName(terrain) });
        // Rivers, oases, cataracts and peaks (rules §7.4–7.5); water may replace the terrain.
        const peaksKnown = Object.values(state.map).flatMap((m) => (m.peakFeet ? [m.peakFeet] : []));
        const water = resolveWater(rng, target, terrain, knowledgeOf(state), peaksKnown, Object.values(state.map).flatMap((m) => (m.river?.waterfallFeet ? [m.river.waterfallFeet] : [])), event.createdAtMillis < DESERT_RIVERS_FROM);
        rng = water.rng;
        terrain = water.result.terrain;
        if (water.result.rolls.length || water.result.notes.length) {
          log.push({ kind: 'water', seat: explorer.seat, hex: target, rolls: water.result.rolls, outcome: water.result.notes.join('; ') || 'no river', brief: waterBrief(water.result, peaksKnown, terrain) });
        }
        map = {
          ...map,
          [target]: { terrain, markers: seats, publishedBy: null, river: water.result.river, oasis: water.result.oasis, oasisKnownTo: water.result.oasis ? seats : [], peakFeet: water.result.peakFeet, tribe: null, nativesCheckedBy: [] }
        };
      } else if (!hexAt(target)?.terrain && !map[target].publishedBy && seats.some((s) => !map[target].markers.includes(s))) {
        // Entering another explorer's unpublished hex places a marker too (rules §7.6); a published hex takes none.
        map = { ...map, [target]: { ...map[target], markers: [...map[target].markers, ...seats.filter((s) => !map[target].markers.includes(s))] } };
      }
      // A later explorer makes his own oasis check on first entering a mapped, river-less desert hex (G-49).
      if (!newlyMapped && map[target] && oasisSearchable(map[target], explorer.seat)) {
        const search = oasisSearch(rng, map[target], explorer.seat);
        rng = search.rng;
        map = { ...map, [target]: search.hex };
        log.push({ kind: 'water', seat: explorer.seat, hex: target, rolls: search.rolls, outcome: search.summary, brief: search.found ? 'the oasis found' : '' });
      }

      // Terrain conflict (rules §7.1): the hex is mapped and claimed, but the expedition turns back.
      if (!canEnter(mode, terrain, chart, target)) {
        log.push({ kind: 'turned-back', seat: explorer.seat, hex: target, rolls: [], outcome: `${terrain.replace(/-/g, ' ')} is impassable ${mode === 'canoe' ? 'by canoe' : mode === 'mounted' ? 'mounted' : 'on foot'}: the expedition turns back`, op: `Turned back from ${target}`, brief: `${terrainName(terrain)}, no way in ${mode === 'canoe' ? 'by canoe' : mode === 'mounted' ? 'mounted' : 'on foot'}` });
        return finish({ ...learn(state), map }, { ...movement, spent: movement.spent + cost, halted: true });
      }

      // Canoes first discovering a cataract going downstream: d6 − 3 canoes go over the falls (rules §7.5).
      let nextChart = chart;
      if (mode === 'canoe' && newlyMapped && map[target].river?.cataract && riverDirection(courseAt(state, from), directionTo(from, target) as Direction) === 'downstream') {
        const r = d6(rng, 'main', { what: `Canoes over the cataract: the die less 3 gives the canoes lost, of ${chart.canoes}`, label: 'Canoes', result: ([v]) => { const over = Math.min(chart.canoes, Math.max(0, v - 3)); return over ? `${v} − 3 = ${v - 3} => ${over < v - 3 ? `All ${over}` : over} canoe${over > 1 ? 's' : ''} lost` : '=> None lost'; } });
        rng = r.state;
        const lostCanoes = Math.min(chart.canoes, Math.max(0, r.value - 3));
        nextChart = { ...chart, canoes: chart.canoes - lostCanoes };
        log.push({ kind: 'canoes', seat: explorer.seat, hex: target, rolls: [{ label: 'canoes over the falls', value: r.value }], outcome: lostCanoes ? `${r.value} − 3 = ${r.value - 3}: ${lostCanoes < r.value - 3 ? `all ${lostCanoes}` : lostCanoes} canoe${lostCanoes > 1 ? 's' : ''} lost over the cataract` : `every canoe survives the cataract (${r.value}, not over 3)` });
      }
      // Natives (rules §7.7): a hex known to hold a tribe asks for a policy; otherwise each explorer rolls once
      // here, unless the hex is published (then the world knows there are none). A joint expedition rolls once.
      let tribes = state.tribes;
      let phase: 'act' | 'natives' = 'act';
      const entered = map[target];
      if (entered) {
        if (entered.tribe != null) phase = 'natives';
        else if (!entered.publishedBy && !entered.nativesCheckedBy.includes(explorer.seat)) {
          const water = entered.river !== null || oasisKnownTo(entered, explorer.seat);
          const found = discoverNatives(rng, entered.terrain, water, target, Math.max(0, ...Object.keys(tribes).map(Number)) + 1);
          rng = found.rng;
          if (found.result.rolls.length) {
            if (found.result.found) {
              const id = Math.max(0, ...Object.keys(tribes).map(Number)) + 1; // never reuse a number (erased tribes leave gaps)
              tribes = { ...tribes, [id]: { id, hex: target, warriors: found.result.warriors, attitude: 0, pending: null, negotiatedBy: [], regard: {}, preachedBy: [], treatedBy: [], defeatedBy: [] } };
              map = { ...map, [target]: { ...entered, tribe: id } };
              phase = 'natives';
              log.push({ kind: 'natives', seat: explorer.seat, hex: target, rolls: found.result.rolls, needed: found.result.needed, outcome: found.result.summary.replace('a tribe of', `tribe ${id} of`), brief: `tribe ${id}, ${count(found.result.warriors, 'warrior')}` });
            } else {
              map = { ...map, [target]: { ...entered, nativesCheckedBy: [...entered.nativesCheckedBy, ...seats.filter((s) => !entered.nativesCheckedBy.includes(s))] } };
              log.push({ kind: 'natives', seat: explorer.seat, hex: target, rolls: found.result.rolls, needed: found.result.needed, outcome: found.result.summary });
            }
          }
        }
      }
      // Every member steps: a zoologist or geologist among them must spend a turn studying an unpublished hex (rules §9), and
      // stepping onto a port across the continent from his port of entry completes an epic transit (rules §12).
      let next: GameState = { ...state, map, tribes };
      let transits = state.transits;
      for (const m of crew) {
        const known = m.known.includes(target) ? m.known : [...m.known, target];
        const naturalist = m.specialties.some((sp) => sp === 'zoology' || sp === 'geology') && !hexAt(target)?.terrain && !map[target]?.publishedBy;
        let moved: ExplorerState = { ...m, location: { kind: 'hex', hex: target }, known, chart: m.seat === holder.seat ? nextChart : m.chart, cameFrom: from, research: naturalist ? { hex: target, done: [] } : null };
        const port = portAt(target);
        const crossing = port ? completeTransit({ ...next, transits }, moved, port) : null;
        if (crossing) {
          moved = { ...moved, transit: crossing.transit };
          transits = [...transits, crossing.transit];
          log.push({ kind: 'transit', seat: m.seat, hex: target, rolls: [], outcome: crossing.note });
        }
        next = replaceExplorer(next, moved);
      }
      const done = finish({ ...next, transits }, { ...movement, spent: movement.spent + cost });
      return phase === 'natives' ? { ...done, turn: { ...done.turn!, phase } } : done;
      } catch (e) {
        // A physical die is asked for part way: the step's lines so far go with the ask (prompt 34).
        if (e instanceof DiceNeeded) e.sofar = [...(e.sofar ?? []), ...tagRolls(log, readOf(rng))];
        throw e;
      }
    }
    default:
      return state;
  }
}
