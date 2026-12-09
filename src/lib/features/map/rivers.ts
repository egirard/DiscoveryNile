// Rivers, oases, cataracts and peaks for a newly mapped hex (rules §7.4–7.5), as pure functions
// over the serialisable PRNG. The caller supplies what is known about every hex; the result says
// what to record for the new hex, and every roll is returned so the table can show it.
import { d6, dice, type DiceAsk, type RngState } from '$lib/game/random';
import { DIRECTIONS, neighbour, opposite, type Direction, type HexId } from './hex';
import { isLand, riverEdges, type Terrain } from './manifest';
import { hasPart, terrainName, type Roll } from './generate';

/** A river course through a hex: where water enters from and where it leaves toward. */
export interface RiverCourse {
  /** Directions the river arrives from (upstream). A direction may point at an unexplored hex. */
  in: Direction[];
  /** Direction the river leaves toward (downstream), or null when the hex is where it ends. */
  out: Direction | null;
  /** The river rises here (blue dot). */
  source: boolean;
  cataract: boolean;
  /** Recorded only when 400 ft or more. */
  waterfallFeet: number | null;
}

export interface HexKnowledge {
  terrain: Terrain | null;
  /** Mapped in play (as opposed to blank). Pre-printed hexes count as mapped. */
  mapped: boolean;
  river: RiverCourse | null;
  /**
   * A river is known to flow into this hex from whichever hex is mapped beside it: a pre-printed river end whose
   * continuation has not been mapped yet, or a lake or swamp the Drainage Basin Rule carries the river on from.
   */
  needsContinuation: boolean;
  /** The numbered river whose mouth this hex is connected to, with its number and the hexes counted so far (drainage.ts). */
  basin?: { name: string; need: number; have: number; has?: (id: HexId) => boolean } | null;
  /**
   * A lake or swamp a river runs into and none out of, with few unexplored hexes left beside it (Drainage Basin
   * Rule): the river is known to flow on out of it through whichever of them is mapped.
   */
  spills?: boolean;
}

export type Knowledge = (id: HexId) => HexKnowledge | null; // null: not on the board

export const isWater = (t: Terrain | null): boolean => t === 'lake' || t === 'swamp' || t === 'jungle-swamp';

export interface RiverResult {
  terrain: Terrain;
  river: RiverCourse | null;
  oasis: boolean;
  peakFeet: number | null;
  rolls: Roll[];
  notes: string[];
}

/** The points of a superlative by its place (rules §12): the highest peak 8, the highest waterfall 4. */
export const PEAK_POINTS = [8, 4, 2, 1];
export const FALL_POINTS = [4, 2, 1];
const COUNTS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
/**
 * Where a record stands among those discovered so far and what that place is worth (prompt 89): "the second highest
 * peak so far, worth 4 points when published!", or "a recorded peak, but four are higher" when it has no place.
 */
export function recordStanding(size: number, others: readonly number[], noun: string, points: readonly number[]): string {
  const higher = others.filter((p) => p > size).length;
  if (higher >= points.length) return `a recorded ${noun}, but ${COUNTS[higher] ?? higher} are higher`;
  return `the ${higher ? `${ORDINALS[higher + 1].replace(' highest', '')} ` : ''}highest ${noun} so far, worth ${points[higher]} point${points[higher] === 1 ? '' : 's'} when published!`;
}

const ORDINALS = ['', 'highest', 'second highest', 'third highest', 'fourth highest', 'fifth highest'];
/** Where a new peak stands among those already discovered on the map (`peaks`, in feet): "the highest discovered so far". */
export function peakStanding(feet: number, peaks: readonly number[]): string {
  const higher = peaks.filter((p) => p > feet).length;
  if (peaks.length === 0) return 'the first discovered and the highest so far';
  if (higher === 0) return peaks.includes(feet) ? 'as high as the highest discovered so far' : 'the highest discovered so far';
  return `the ${ORDINALS[higher + 1] ?? `${higher + 1}th highest`} discovered so far`;
}

/** Pre-printed river edges as a course (downstream edge → out, upstream edges → in). */
export function printedCourse(id: HexId): RiverCourse | null {
  const edges = riverEdges(id);
  if (!edges.length) return null;
  const out = edges.find((e) => e.downstream)?.direction ?? null;
  return { in: edges.filter((e) => !e.downstream).map((e) => e.direction), out, source: false, cataract: false, waterfallFeet: null };
}

/**
 * A step taken (its event made) before this moment maps rivers in desert by the first reading of the rule, a river
 * there connecting only to explored hexes (prompt 123, G-232): a game in play is replayed from its events, and the
 * dice already thrown for those steps were thrown for that reading. 2026-12-09 18:40 UTC.
 */
export const DESERT_RIVERS_FROM = 1_796_841_600_000;

/**
 * Resolve the water features of `id` after its basic terrain is known. `know` describes the
 * neighbours. `seat` is unused here but kept for symmetry with the reducer.
 */
export function resolveWater(rng: RngState, id: HexId, terrain: Terrain, know: Knowledge, peaks: readonly number[] = [], falls: readonly number[] = [], desertBars = false): { rng: RngState; result: RiverResult } {
  const rolls: Roll[] = [];
  const notes: string[] = [];
  const roll = (label: string, ask: DiceAsk = { what: `Roll a D6 for ${label}`, label }) => {
    const r = d6(rng, 'main', ask);
    rng = r.state;
    rolls.push({ label, value: r.value });
    return r.value;
  };
  const nb = (d: Direction) => {
    const n = neighbour(id, d);
    return isLand(n) ? know(n) : null;
  };
  // Mountain peaks (rules §7.5): whenever mountain terrain is discovered.
  let peakFeet: number | null = null;
  if (hasPart(terrain, 'mountain')) {
    const r = dice(rng, 3, 'main', { what: "3D6 multiplied, plus 100, gives the mountain's height in hundreds of feet", hint: 'over 15,000 ft is recorded', label: 'Height', result: (vs) => { const hundreds = vs.reduce((a, b) => a * b, 1) + 100; const feet = hundreds * 100; return `${vs.join(' × ')} + 100 = ${hundreds} => ${feet.toLocaleString('en-US')} ft: ${feet > 15000 ? recordStanding(feet, peaks, 'peak', PEAK_POINTS) : 'not recorded (15,000 or under)'}`; } });
    rng = r.state;
    r.values.forEach((v, i) => rolls.push({ label: `peak die ${i + 1}`, value: v }));
    const product = r.values.reduce((a, b) => a * b, 1);
    const hundreds = product + 100;
    // The sum in full (prompt 71): "5 × 6 × 4 = 120, plus 100 = 220 hundred feet", then what it makes of the mountain.
    const sum = `${r.values.join(' × ')} = ${product}, plus 100 = ${hundreds} hundred feet`;
    if (hundreds > 150) {
      peakFeet = hundreds * 100;
      notes.push(`${sum}: a record-breaking peak of ${peakFeet.toLocaleString('en-US')} ft (over 15,000), ${peakStanding(peakFeet, peaks)}`);
    } else notes.push(`${sum}: a mountain of ${(hundreds * 100).toLocaleString('en-US')} ft, no record (15,000 or under)`);
  }

  // Water hexes have no visible river course (rules §7.4); rivers that reach them simply end there.
  if (isWater(terrain)) return { rng, result: { terrain, river: null, oasis: false, peakFeet, rolls, notes } };

  // Rivers known to flow OUT of the new hex: a neighbour expects water from here.
  const outflows: Direction[] = [];
  const inflows: Direction[] = [];
  for (const d of DIRECTIONS) {
    const n = nb(d);
    if (!n) continue;
    const back = opposite(d);
    // A body of water the river must be carried on from or out of touches the new hex along one side or several:
    // one river, by the first of its hexes met.
    const lake = isWater(n.terrain);
    if (n.river?.in.includes(back)) outflows.push(d);
    else if (n.needsContinuation && !(lake && outflows.some((o) => isWater(nb(o)!.terrain) && nb(o)!.needsContinuation))) outflows.push(d);
    if (n.river?.out === back) inflows.push(d);
    else if (n.spills && lake && !inflows.some((o) => nb(o)!.spills)) inflows.push(d);
  }
  const candidate = (d: Direction): boolean => {
    const n = nb(d);
    if (!n) return false;
    // Unexplored country may take the river, in desert as anywhere (prompt 123). "Desert hexes only have rivers
    // running through them to or from adjacent, previously-explored hexes" (Rules: Oasis Finding) says a desert hex
    // has a river only when one already reaches it from an explored hex, which is the case wherever this is asked:
    // no river rises in desert (a source there is an oasis), but one that has come this far carries on.
    // `desertBars` is the first reading, kept for the steps taken under it (DESERT_RIVERS_FROM): their dice were thrown for it.
    if (!n.mapped) return !(desertBars && terrain === 'desert');
    // Not the water the river already runs to or from here: that would have it flow uphill.
    return isWater(n.terrain) && !outflows.includes(d) && !inflows.includes(d) && !n.needsContinuation && !n.spills;
  };
  // The Drainage Basin Rule: until the number at the mouth is reached (this hex counted), the river may not end here.
  const basin = outflows.map((d) => nb(d)!.basin).find((b) => b) ?? null;
  // A printed river's last hex, itself unexplored, is counted already.
  const reached = basin ? basin.have + (basin.has?.(id) ? 0 : 1) : 0;
  const unsatisfied = basin !== null && reached < basin.need;

  let river: RiverCourse | null = null;
  if (outflows.length >= 2) {
    // Several rivers leave here: it must be a lake, a swamp or a jungle-swamp.
    const v = roll('lake, swamp or jungle-swamp', { what: 'Two rivers leave this hex, so it is water: Roll a D6', hint: '1 or 2 lake, 3 or 4 swamp, 5 or 6 jungle with swamp', label: 'Water', result: ([x]) => (x <= 2 ? '=> Lake' : x <= 4 ? '=> Swamp' : '=> Jungle with swamp') });
    const water: Terrain = v <= 2 ? 'lake' : v <= 4 ? 'swamp' : 'jungle-swamp';
    notes.push(`two rivers leave this hex, so it is water: ${v} makes it ${water}`);
    return { rng, result: { terrain: water, river: null, oasis: false, peakFeet, rolls, notes } };
  }
  if (outflows.length === 1) {
    const out = outflows[0];
    if (inflows.length) {
      river = { in: inflows, out, source: false, cataract: false, waterfallFeet: null };
      notes.push('the rivers connect');
    } else {
      const ways = DIRECTIONS.filter(candidate);
      const from = (d: Direction) => `the ${nb(d)!.mapped ? 'water' : 'unexplored hex'} in direction ${d}`;
      const drained = basin ? `the ${basin.name} drains ${reached} of ${basin.need} hexes` : '';
      if (!unsatisfied || ways.length === 0) {
        const d = roll('where the river comes from', { what: 'Where does the river come from? Roll a D6', hint: 'water or unexplored country that way, else it rises here', label: 'Comes from', result: ([x]) => (candidate(x as Direction) ? `=> Direction ${x}` : `=> Nothing in direction ${x}: the river rises here`) }) as Direction;
        if (candidate(d)) {
          river = { in: [d], out, source: false, cataract: false, waterfallFeet: null };
          notes.push(`the river comes from ${from(d)}`);
        } else {
          river = { in: [], out, source: true, cataract: false, waterfallFeet: null };
          notes.push(`the river rises here: nothing for it to come from in direction ${d}${unsatisfied ? ` (${drained}, but there is nowhere for it to come from)` : ''}`);
        }
      } else if (ways.length === 1) {
        // It may not end, and there is one way only: no die (Rules: Drainage Basin Rule).
        river = { in: [ways[0]], out, source: false, cataract: false, waterfallFeet: null };
        notes.push(`${drained}, so the river may not rise here: it comes from ${from(ways[0])}, the only way`);
      } else {
        // It may not end here, so it branches in two: either branch may end, not both; two that come the same way are one.
        const a = roll('where the first branch comes from', { what: 'Where does the river come from? Roll a D6 for its first branch', hint: `${drained}, so it branches: water or unexplored country that way, else this branch ends`, label: 'First branch', result: ([x]) => (candidate(x as Direction) ? `=> Direction ${x}` : `=> Nothing in direction ${x}: this branch ends`) }) as Direction;
        const first = candidate(a) ? a : null;
        let second: Direction | null = null;
        const passed: Direction[] = [];
        if (first !== null) {
          const b = roll('where the second branch comes from', { what: 'Where does the river come from? Roll a D6 for its second branch', hint: 'water or unexplored country that way, else this branch ends', label: 'Second branch', result: ([x]) => (x === first ? `=> Direction ${x} too: the branches are one` : candidate(x as Direction) ? `=> Direction ${x}` : `=> Nothing in direction ${x}: this branch ends`) }) as Direction;
          second = candidate(b) ? b : null;
        } else {
          for (let i = 0; i < 12 && second === null; i++) {
            const b = roll('where the second branch comes from', { what: 'Where does the river come from? Roll a D6 for its second branch', hint: 'the first ended, so this one may not: water or unexplored country that way, else roll again', label: 'Second branch', result: ([x]) => (candidate(x as Direction) ? `=> Direction ${x}` : `=> Not in direction ${x}. Roll a D6 again.`) }) as Direction;
            if (candidate(b)) second = b;
            else passed.push(b);
          }
          if (second === null) second = ways[0];
        }
        const ins = [...new Set([first, second].filter((d): d is Direction => d !== null))];
        river = { in: ins, out, source: false, cataract: false, waterfallFeet: null };
        notes.push(
          `${drained}, so the river may not rise here and branches: ` +
            (ins.length === 2
              ? `one branch comes from ${from(ins[0])}, the other from ${from(ins[1])}`
              : first !== null && second === first
                ? `both branches come from ${from(first)}, one river`
                : first === null
                  ? `the first branch ends (nothing in direction ${a}), the second comes from ${from(second!)}${passed.length ? ` (not ${passed.join(', ')})` : ''}`
                  : `one branch comes from ${from(first)}, the other ends`)
        );
      }
    }
  } else if (inflows.length) {
    // Rivers flow INTO the new hex: they must leave somewhere, or the hex is a great salt lake.
    const exits = DIRECTIONS.filter(candidate);
    if (!exits.length) {
      notes.push('nowhere for the river to go: a great salt lake');
      return { rng, result: { terrain: 'lake', river: null, oasis: false, peakFeet, rolls, notes } };
    }
    // Why a river is here at all, when it comes out of water no river was drawn from (prompt 117): the Drainage
    // Basin Rule carries a river on out of a lake or swamp that has one flowing in and none out.
    const from = inflows.find((d) => nb(d)!.spills && nb(d)!.river?.out !== opposite(d));
    const spilt = from ? `the ${terrainName(nb(from)!.terrain!)} in direction ${from} has a river in and none out, so it runs on through here; ` : '';
    let out: Direction | null = null;
    const passed: Direction[] = [];
    for (let i = 0; i < 12 && out === null; i++) {
      const d = roll('where the river goes', { what: 'Where does the river flow on? Roll a D6', hint: `${spilt}water or unexplored country that way, else roll again`, label: 'Flows on', result: ([x]) => (exits.includes(x as Direction) ? `=> Direction ${x}` : `=> Not in direction ${x}. Roll a D6 again.`) }) as Direction;
      if (exits.includes(d)) out = d;
      else passed.push(d);
    }
    if (out === null) out = exits[0];
    river = { in: inflows, out, source: false, cataract: false, waterfallFeet: null };
    notes.push(`the river flows on in direction ${out}${passed.length ? ` (not ${passed.join(', ')}: mapped land there)` : ''}`);
  } else {
    // No rivers known in or out: maybe a source (an oasis in desert).
    const v = roll('a river source?', { what: terrain === 'desert' ? 'Any oasis? Roll a D6' : 'River source? Roll a D6', hint: terrain === 'desert' ? 'even and there might be one here' : 'even and a river might rise here', label: terrain === 'desert' ? 'Oasis?' : 'River?', result: ([x]) => (x % 2 === 0 ? `=> ${terrain === 'desert' ? 'There might be an oasis here!' : 'A river might rise here!'}` : `=> No ${terrain === 'desert' ? 'oasis' : 'river'}`) });
    if (v % 2 === 0) {
      const d = roll('which way it flows', { what: terrain === 'desert' ? 'Is there an oasis? Roll a D6' : 'Which way does it flow? Roll a D6', hint: 'it needs water or unexplored country that way', label: terrain === 'desert' ? 'Oasis?' : 'Flows', result: ([x]) => { const to = nb(x as Direction); return to && (!to.mapped || isWater(to.terrain)) ? (terrain === 'desert' ? '=> Discovered an oasis!' : `=> A river rises here and flows in direction ${x}!`) : `=> Direction ${x} is mapped land: no ${terrain === 'desert' ? 'oasis' : 'river'} after all`; } }) as Direction;
      const n = nb(d);
      if (n && (!n.mapped || isWater(n.terrain))) {
        if (terrain === 'desert') {
          notes.push(`${v} is even: an oasis (in desert a source is an oasis)`);
          return { rng, result: { terrain, river: null, oasis: true, peakFeet, rolls, notes } };
        }
        river = { in: [], out: d, source: true, cataract: false, waterfallFeet: null };
        notes.push(`${v} is even: a river rises here and flows in direction ${d}`);
      } else notes.push(`${v} is even, but direction ${d} is mapped land: no river`);
    } else notes.push(`${v} is odd: no river`);
  }

  // Cataracts (rules §7.5) whenever a river is mapped in a hex that is not water.
  if (river) {
    const v = roll('cataract?', { what: 'Any cataract? Roll a D6', hint: hasPart(terrain, 'mountain') ? '2 to 4 finds one in mountain' : terrain === 'desert' ? '1 or 2 finds one in desert' : `1 finds one in ${terrainName(terrain)}`, label: 'Cataract?', result: ([x]) => ((hasPart(terrain, 'mountain') ? x >= 2 && x <= 4 : terrain === 'desert' ? x <= 2 : x === 1) ? '=> Discovered a cataract!' : '=> No cataract') });
    const found = hasPart(terrain, 'mountain') ? v >= 2 && v <= 4 : terrain === 'desert' ? v <= 2 : v === 1;
    if (found) {
      river.cataract = true;
      const h = dice(rng, 4, 'main', { what: "4D6 multiplied gives the waterfall's height in feet", hint: '400 ft or more is recorded', label: 'Waterfall', result: (vs) => { const ft = vs.reduce((a, b) => a * b, 1); return `${vs.join(' × ')} = ${ft} => ${ft.toLocaleString('en-US')} ft: ${ft >= 400 ? recordStanding(ft, falls, 'waterfall', FALL_POINTS) : 'not recorded (under 400)'}`; } });
      rng = h.state;
      h.values.forEach((x, i) => rolls.push({ label: `waterfall die ${i + 1}`, value: x }));
      const feet = h.values.reduce((a, b) => a * b, 1);
      if (feet >= 400) river.waterfallFeet = feet;
      notes.push(`a cataract on a ${v}${feet >= 400 ? ` with a ${feet} ft fall (${h.values.join(' × ')}, a record from 400)` : ` (its fall of ${feet} ft, ${h.values.join(' × ')}, under the 400 recorded)`}`);
    } else notes.push(`no cataract (${v})`);
  }
  return { rng, result: { terrain, river, oasis: false, peakFeet, rolls, notes } };
}

/** Following a river from `from` toward `to`? Uses the course of `from`. */
export function riverDirection(course: RiverCourse | null, d: Direction): 'downstream' | 'upstream' | null {
  if (!course) return null;
  if (course.out === d) return 'downstream';
  if (course.in.includes(d)) return 'upstream';
  return null;
}
