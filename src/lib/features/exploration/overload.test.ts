// An expedition cannot move overland with more gear than its bearers and animals carry (rules §4; PROMPTS.md,
// prompt 43): the camp (cache, dismiss) is the way out, on the same turn.
import { beforeEach, describe, expect, it } from 'vitest';
import { reduce } from '$lib/game/reduce';
import { created, event, resetSequence } from '$lib/game/test-fixtures';
import { moveTargets } from './reducer';

beforeEach(resetSequence);

const LAYOUT = { bottom: 2, top: 2, left: 1, right: 1 };
const seatAndCommission = (seat: string) => [event('seat/taken', { seat, uid: `table:${seat}` }), event('explorer/commissioned', { seat, specialties: [] })];
const pass = (seat: string, s: ReturnType<typeof reduce>) => {
  const e = s.explorers.find((x) => x.seat === seat)!;
  return s.turn!.phase === 'discard' ? [event('cards/discarded', { seat, cardIds: [e.hand[0]] }), event('turn/ended', { seat })] : [event('turn/ended', { seat })];
};
/** Seed 863 as scenario 023: bottom-1 at Mombasa with $700, outfitted with three bearers under a hundred rations and five muskets. */
function overloadedAtMombasa() {
  const base = [created('ABCDE', LAYOUT, 863, { main: [6, 6, 6, 6, 1, 1, 1, 1], hunting: [1, 1, 1] }), ...seatAndCommission('bottom-1'), ...seatAndCommission('top-1'), event('game/started', {})];
  let events = [...base, event('voyage/booked', { seat: 'bottom-1', port: 'mombasa' }), event('turn/ended', { seat: 'bottom-1' })];
  events = [...events, ...pass('top-1', reduce(events))];
  events = [...events, ...pass('top-1', reduce(events))];
  return [...events, event('expedition/outfitted', { seat: 'bottom-1', purchases: { askaris: 5, bearers: 3, food: 100, muskets: 5 } })];
}

describe('the load overland in play', () => {
  it('offers no step while the load is more than is carried, refuses a move with the reason, and moves once the camp has lightened it', () => {
    const events = overloadedAtMombasa();
    const s = reduce(events);
    expect(s.diagnostics).toEqual([]);
    const me = () => s.explorers.find((e) => e.seat === 'bottom-1')!;
    expect(me().chart).toMatchObject({ bearers: 3, food: 100, muskets: 5 });
    expect(moveTargets(s, me())).toEqual([]);
    const refused = reduce([...events, event('expedition/moved', { seat: 'bottom-1', path: ['c25r11'] })]);
    expect(refused.diagnostics.map((d) => d.reason)).toEqual(['cannot move overland: 105 units to carry, the bearers, animals and explorer carry 40; cache or dismiss at the camp first']);
    // Seventy rations and the muskets cached at the port: thirty units on three bearers, and the way is open the same turn.
    const lightened = [...events, event('expedition/reorganised', { seat: 'bottom-1', action: 'cache', item: 'food', count: 70 }), event('expedition/reorganised', { seat: 'bottom-1', action: 'cache', item: 'muskets', count: 5 })];
    const l = reduce(lightened);
    expect(l.diagnostics).toEqual([]);
    expect(moveTargets(l, l.explorers.find((e) => e.seat === 'bottom-1')!).map((t) => t.hex).sort()).toEqual(['c24r11', 'c24r12', 'c24r13', 'c25r11']);
    const moved = reduce([...lightened, event('expedition/moved', { seat: 'bottom-1', path: ['c25r11'] })]);
    expect(moved.diagnostics).toEqual([]);
    expect(moved.explorers.find((e) => e.seat === 'bottom-1')!.location).toEqual({ kind: 'hex', hex: 'c25r11' });
    // Dismissing instead would not help: the men carry the load. Eating is not open to a foot expedition without animals.
    const dismissed = reduce([...events, event('expedition/reorganised', { seat: 'bottom-1', action: 'dismiss', item: 'bearers', count: 1 })]);
    expect(moveTargets(dismissed, dismissed.explorers.find((e) => e.seat === 'bottom-1')!)).toEqual([]);
  });
  it('lets the explorer carry ten himself, and an askari deserts each evening from then on (RQ-20; prompt 94)', () => {
    // Sixty rations and the muskets cached: forty units, thirty on the bearers and ten on the explorer's own back.
    const carrying = [...overloadedAtMombasa(), event('expedition/reorganised', { seat: 'bottom-1', action: 'cache', item: 'food', count: 60 }), event('expedition/reorganised', { seat: 'bottom-1', action: 'cache', item: 'muskets', count: 5 })];
    const c = reduce(carrying);
    expect(moveTargets(c, c.explorers.find((e) => e.seat === 'bottom-1')!).length).toBe(4);
    let events = [...carrying, event('expedition/moved', { seat: 'bottom-1', path: ['c25r11'] }), event('turn/ended', { seat: 'bottom-1' })];
    const evening = reduce(events);
    expect(evening.diagnostics).toEqual([]);
    const me = (s: ReturnType<typeof reduce>) => s.explorers.find((e) => e.seat === 'bottom-1')!;
    expect(me(evening)).toMatchObject({ respectLost: true, chart: { askaris: 4 } });
    expect(me(evening).lastMeal!.outcome).toContain('the explorer carried 10 himself: 1 askari deserts');
    // The next turn he stays and carries nothing: the respect is not won back, and another askari goes.
    events = [...events, ...pass('top-1', evening)];
    events = [...events, event('turn/ended', { seat: 'bottom-1' })];
    const next = reduce(events);
    expect(next.diagnostics).toEqual([]);
    // (The morning's disaster card takes a man of its own, so the count is read from the evening's line.)
    expect(me(next).respectLost).toBe(true);
    expect(me(next).chart!.askaris).toBeLessThan(4);
    expect(me(next).lastMeal!.outcome).toContain('the explorer has carried: 1 askari deserts');
  });
});
