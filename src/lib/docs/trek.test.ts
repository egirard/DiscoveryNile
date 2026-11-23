// The generator of tests/e2e/028-epic-transits/trek.json (PROMPTS.md, prompt 97): the walk from Mombasa to the hex
// before Khartoum that scenario 028 replays, played here by the game's own rules so the events fit whatever the rules
// now make of the seed's dice. It is no test of the game: it runs only when asked (`bun run fixtures:trek`), after a
// change to the rules that the recorded walk no longer survives. The walk steers for the hex before Khartoum by the
// shortest way round the water it has mapped, preferring ground not yet trodden; several outfits, two paces and a
// little chance in the choice of each step are tried, and the shortest walk that arrives is written.
import { it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { reduce, reduceOne } from '$lib/game/reduce';
import { isWater } from '$features/map/rivers';
import { created, event, resetSequence } from '$lib/game/test-fixtures';
import { moveTargets } from '$features/exploration/reducer';
import type { GameEvent } from '$lib/game/events';
import type { GameState } from '$lib/game/state';
import { neighbours, type HexId } from '$features/map/hex';
import { hexAt, isLand } from '$features/map/manifest';
import { northEast } from '$features/scoring/transits';

const FILE = 'tests/e2e/028-epic-transits/trek.json';
const LAYOUT = { bottom: 2, top: 2, left: 1, right: 1 };
const GOAL: HexId = 'c21r2';
const KHARTOUM: HexId = 'c20r1';
/** Outfits to try, in order, each at full pace and at a step a turn. */
const OUTFITS: Record<string, number>[] = [{ bearers: 16, askaris: 9, food: 40 }, { bearers: 20, askaris: 8, food: 50 }, { bearers: 25, askaris: 6, food: 75 }, { bearers: 30, askaris: 4, food: 100 }];
/** How many walks to try for each outfit and pace, each with its own run of chance. */
const TRIES = 40;
interface Recorded { seed: number; dice: Record<string, number[]> }

/**
 * Steps to the goal from every hex, round the water known (printed or mapped): no expedition on foot enters it. The
 * printed hexes of the north-east edge are left out too: a crossing may not touch them (G-91).
 */
function stepsToGoal(state: GameState): Map<HexId, number> {
  const lake = (h: HexId) => isWater(state.map[h]?.terrain ?? hexAt(h)!.terrain); // lake, swamp, jungle-swamp: none is entered on foot
  const dist = new Map<HexId, number>([[GOAL, 0]]);
  const queue = [GOAL];
  for (let i = 0; i < queue.length; i++) for (const n of neighbours(queue[i])) if (isLand(n) && !lake(n) && !northEast(n) && !dist.has(n)) { dist.set(n, dist.get(queue[i])! + 1); queue.push(n); }
  return dist;
}

function walk(old: Recorded, outfit: Record<string, number>, careful: boolean, chance: number): { played: GameEvent[]; summary: string } {
  // A small generator of its own (the game's dice are the seed's): which of two near-equal steps is taken.
  let lcg = (chance * 2654435761) >>> 0;
  const rand = () => ((lcg = (Math.imul(lcg, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  resetSequence();
  const seatAndCommission = (seat: string) => [event('seat/taken', { seat, uid: `table:${seat}` }), event('explorer/commissioned', { seat, specialties: [] })];
  // As the scenario opens the table: both seats commissioned, the game started and begun, the hands looked at.
  const opening: GameEvent[] = [created('ABCDE', LAYOUT, old.seed, old.dice), ...seatAndCommission('bottom-1'), ...seatAndCommission('top-1'), event('game/started', {}), event('game/begun', {}), event('cards/seen', { seat: 'bottom-1' }), event('cards/seen', { seat: 'top-1' })];
  const played: GameEvent[] = [];
  let s = reduce(opening);
  const play = (type: GameEvent['type'], payload: Record<string, unknown>) => {
    const e = event(type, payload);
    played.push(e);
    const next = reduceOne(s, e);
    if (next.diagnostics.length) throw new Error(`${type} ${JSON.stringify(payload)} refused: ${next.diagnostics.at(-1)!.reason}`);
    return next;
  };
  if (s.turn!.current !== 'bottom-1') throw new Error('the trek wants bottom-1 first');
  s = play('voyage/booked', { seat: 'bottom-1', port: 'mombasa' });
  const trodden = new Map<string, number>();
  let outfitted = false;
  for (let i = 0; i < 600; i++) {
    const turn = s.turn!;
    const seat = turn.current;
    const me = s.explorers.find((e) => e.seat === 'bottom-1')!;
    if (me.location.kind === 'dead') throw new Error(`the explorer died in round ${turn.round}: ${me.fate?.cause}`);
    if (turn.phase === 'discard') { s = play('cards/discarded', { seat, cardIds: [s.explorers.find((e) => e.seat === seat)!.hand[0]] }); continue; }
    if (turn.phase === 'disaster') { s = play('disaster/faced', { seat }); continue; }
    if (turn.phase !== 'act') throw new Error(`the trek met phase ${turn.phase} in round ${turn.round}`);
    if (seat !== 'bottom-1') { s = play('turn/ended', { seat }); continue; }
    if (me.location.kind === 'port' && !me.chart && !outfitted) { s = play('expedition/outfitted', { seat, purchases: outfit }); outfitted = true; continue; }
    if ((me.location.kind === 'hex' || me.location.kind === 'port') && me.chart) {
      const here = me.location.kind === 'hex' ? me.location.hex : null;
      const targets = moveTargets(s, me).map((t) => t.hex).filter((h) => h === KHARTOUM || !northEast(h));
      // Arrived before Khartoum with the last step still to make: the scenario makes it.
      if (here === GOAL && targets.includes(KHARTOUM)) {
        // Told again from the first event, as the table will replay it.
        const again = reduce([...opening, ...played]);
        const there = again.explorers.find((e) => e.seat === 'bottom-1')!.location;
        if (again.diagnostics.length || !(there.kind === 'hex' && there.hex === GOAL)) throw new Error('the walk does not replay');
        return { played, summary: `${played.length} events, round ${turn.round}, chart ${JSON.stringify(me.chart)}` };
      }
      if (here !== GOAL && !turn.moved && targets.length && !(careful && turn.movement && turn.movement.spent > 0)) {
        const dist = stepsToGoal(s);
        const worth = (h: HexId) => (dist.get(h) ?? 999) + 3 * (trodden.get(h) ?? 0) + (chance ? rand() * 1.5 : 0);
        const scored = new Map(targets.map((h) => [h, worth(h)]));
        const to = [...targets].sort((x, y) => scored.get(x)! - scored.get(y)!)[0];
        s = play('expedition/moved', { seat, path: [to] });
        const now = s.explorers.find((e) => e.seat === 'bottom-1')!;
        if (now.location.kind === 'hex' && now.location.hex === to) trodden.set(to, (trodden.get(to) ?? 0) + 1);
        continue;
      }
    }
    // A failed lost check has ended the turn already; else end it.
    if (s.turn!.current === 'bottom-1') s = play('turn/ended', { seat });
  }
  throw new Error(`the trek did not arrive by round ${s.turn!.round}`);
}

it.runIf(process.env.TREK === '1')('plays the trek of scenario 028 and writes its events', { timeout: 600_000 }, () => {
  const old = JSON.parse(readFileSync(FILE, 'utf8')) as Recorded;
  const failures: string[] = [];
  let best: { played: GameEvent[]; how: string; summary: string } | null = null;
  for (let chance = 0; chance < TRIES; chance++) {
    for (const outfit of OUTFITS) {
      for (const careful of [false, true]) {
        const how = `${JSON.stringify(outfit)}${careful ? ', a step a turn' : ''}${chance ? `, chance ${chance}` : ''}`;
        try {
          const { played, summary } = walk(old, outfit, careful, chance);
          // The shortest walk is the trek: the scenario replays every event of it.
          if (!best || played.length < best.played.length) best = { played, how, summary };
        } catch (e) {
          failures.push(`${how}: ${(e as Error).message}`);
        }
      }
    }
  }
  if (!best) throw new Error(`no walk arrived:\n${failures.join('\n')}`);
  writeFileSync(FILE, JSON.stringify({ seed: old.seed, dice: old.dice, events: best.played.map((e) => ({ type: e.type, payload: e.payload })) }, null, 1) + '\n');
  console.log(`trek: ${best.how}: ${best.summary}`);
});
