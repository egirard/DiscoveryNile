// The box beside the hex (PROMPTS.md, prompts 108, 112 and 113): the pure part, on a game played with physical dice.
import { beforeEach, describe, expect, it } from 'vitest';
import { reduce } from '$lib/game/reduce';
import { created, event, resetSequence } from '$lib/game/test-fixtures';
import { card } from '$features/cards/deck';
import { moveTargets } from '$features/exploration/reducer';
import type { GameEvent } from '$lib/game/events';
import { answeredColumn, invalidDirections, pendingColumn } from './roll-box';

beforeEach(resetSequence);

const LAYOUT = { bottom: 2, top: 2, left: 1, right: 1 };
const seatAndCommission = (seat: string) => [event('seat/taken', { seat, uid: `table:${seat}` }), event('explorer/commissioned', { seat, specialties: [] })];

/** Seed 24 (scenario 052): bottom-1 lands at Mombasa on its ticket and outfits; physical dice are then switched on and it steps west into the blank hex c24r12. */
function stepping(): GameEvent[] {
  let events = [created('ABCDE', LAYOUT, 24, { main: [6, 6, 6, 6, 1, 1, 1, 1] }), ...seatAndCommission('bottom-1'), ...seatAndCommission('top-1'), event('game/started', {}), event('game/begun', {})];
  const s0 = reduce(events);
  const ticket = s0.explorers.find((e) => e.seat === 'bottom-1')!.hand.find((id) => card(id).donation.kind === 'ticket')!;
  events = [...events, event('voyage/booked', { seat: 'bottom-1', port: 'mombasa', ticketCardId: ticket }), event('turn/ended', { seat: 'bottom-1' })];
  for (let i = 0; i < 4 && reduce(events).turn!.current === 'top-1'; i++) {
    const s = reduce(events);
    const top = s.explorers.find((e) => e.seat === 'top-1')!;
    if (s.turn!.phase === 'discard') events = [...events, event('cards/discarded', { seat: 'top-1', cardIds: [top.hand[0]] })];
    events = [...events, event('turn/ended', { seat: 'top-1' })];
  }
  events = [...events, event('expedition/outfitted', { seat: 'bottom-1', purchases: { askaris: 2, bearers: 8, food: 60 } }), event('dice/physical', { on: true })];
  const s = reduce(events);
  expect(moveTargets(s, s.explorers.find((e) => e.seat === 'bottom-1')!).map((t) => t.hex)).toContain('c24r12');
  return [...events, event('expedition/moved', { seat: 'bottom-1', path: ['c24r12'] })];
}
const roll = (values: number[]) => event('dice/rolled', { seat: 'bottom-1', values });

describe('the column an ask opens beside its hex', () => {
  it('a single die lists its six faces with what each means; a direction die lists what lies each way, the empty ways marked as no result', () => {
    const lost = reduce(stepping());
    expect(lost.diagnostics).toEqual([]);
    const box = pendingColumn(lost)!;
    expect(box).toMatchObject({ hex: 'c24r12', seat: 'bottom-1' });
    expect(box.column).toMatchObject({ heading: 'Lost? Roll a D6', count: 1, rolled: null, result: null });
    expect(box.column.hint).toMatch(/finds the way/);
    expect(box.column.rows!.map((r) => r.face)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(box.column.rows!.map((r) => r.text))).toEqual(new Set(['Lost!', 'Not lost']));
    const direction = reduce([...stepping(), roll([6])]);
    expect(direction.awaiting!.prompt).toMatch(/neighbour to copy/);
    // Prompt 116: the die for the neighbour to copy has its column too. West of Mombasa nothing is mapped in directions 4 to 6.
    const ways = pendingColumn(direction)!.column;
    expect(ways.heading).toBe('Terrain in the new hex: Roll a D6 for the neighbour to copy');
    expect(ways.rows!.filter((r) => r.invalid).map((r) => r.face)).toEqual(invalidDirections(direction.awaiting));
    expect(ways.rows!.filter((r) => r.invalid).every((r) => r.text === 'Nothing to copy' && r.again)).toBe(true);
    expect(ways.rows!.filter((r) => !r.invalid).every((r) => /^[A-Z][a-z ]+$/.test(r.text))).toBe(true);
    expect(invalidDirections(direction.awaiting)).toEqual(expect.arrayContaining([4, 5, 6]));
    expect(invalidDirections(lost.awaiting)).toEqual([]);
  });
  it('the dice in, the column is answered with them and what they meant; the terrain table marks the faces that roll again', () => {
    const events = stepping();
    const lost = reduce(events);
    const after = reduce([...events, roll([6])]);
    const answered = answeredColumn(lost, after)!;
    expect(answered.column).toMatchObject({ heading: 'Lost? Roll a D6', rolled: [6] });
    expect(answered.column.result).toMatch(/=> Not lost$/);
    expect(answeredColumn(lost, lost)).toBeNull();
    // Directions 1 and 6 from c24r12 are blank: the table is rolled on.
    const table = reduce([...events, roll([6]), roll([1]), roll([6])]);
    const column = pendingColumn(table)!.column;
    expect(column.heading).toBe('Terrain in the new hex: Roll a D6');
    expect(column.hint).toBeNull();
    expect(column.rows!.map((r) => r.text)).toEqual(['Desert', 'Mountain', 'Swamp', 'Jungle', 'Veldt', 'Lake']);
    expect(column.rows!.filter((r) => r.again).map((r) => r.face)).toEqual([2, 3, 4]);
    // A 4, jungle: the second die's column says what it hides, face by face.
    const mixed = reduce([...events, roll([6]), roll([1]), roll([6]), roll([4])]);
    expect(answeredColumn(table, mixed)!.column).toMatchObject({ heading: 'Terrain in the new hex: Roll a D6', rolled: [4] });
    expect(pendingColumn(mixed)!.column).toMatchObject({ heading: 'Jungle alone? Roll a D6', hint: '2 adds mountain, 3 adds swamp' });
    expect(pendingColumn(mixed)!.column.rows!.map((r) => r.text)).toEqual(['Jungle alone', 'Jungle with mountain', 'Jungle with swamp', 'Jungle alone', 'Jungle alone', 'Jungle alone']);
  });
});

describe('every ask of a turn thrown in a hex (prompt 114)', () => {
  it('the evening\'s hunt opens its column beside the hex the expedition camps in; the roll for first player, thrown in Europe, opens none', () => {
    const opening = [created('ABCDE', LAYOUT, 24), ...seatAndCommission('bottom-1'), ...seatAndCommission('top-1'), event('dice/physical', { on: true }), event('game/started', {})];
    const first = reduce(opening);
    expect(first.awaiting!.prompt).toMatch(/Who goes first/);
    expect(pendingColumn(first)).toBeNull();
    // The step into c24r12 with every die a 3, until nothing more is asked; then the turn ends where it stands.
    let events = stepping();
    for (let i = 0; i < 40 && reduce(events).awaiting; i++) events = [...events, roll(Array.from({ length: reduce(events).awaiting!.count }, () => 3))];
    const stepped = reduce(events);
    expect(stepped.awaiting).toBeNull();
    const at = stepped.explorers.find((e) => e.seat === 'bottom-1')!.location;
    expect(at).toMatchObject({ kind: 'hex' });
    const evening = reduce([...events, event('turn/ended', { seat: 'bottom-1' })]);
    expect(evening.awaiting!.prompt).toMatch(/^Hunt/);
    const box = pendingColumn(evening)!;
    expect(box).toMatchObject({ hex: (at as { hex: string }).hex, seat: 'bottom-1' });
    expect(box.column.heading).toBe('Hunt: Roll a D6');
    expect(box.column.rows!.map((r) => r.face)).toEqual([1, 2, 3, 4, 5, 6]);
    const fed = reduce([...events, event('turn/ended', { seat: 'bottom-1' }), roll([3])]);
    expect(answeredColumn(evening, fed)!.column).toMatchObject({ heading: 'Hunt: Roll a D6', rolled: [3] });
  });
});
