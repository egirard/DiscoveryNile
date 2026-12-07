// A turn in Europe as the table plays it (PROMPTS.md, prompt 105): the pure part.
import { beforeEach, describe, expect, it } from 'vitest';
import { reduce } from '$lib/game/reduce';
import { created, event, resetSequence } from '$lib/game/test-fixtures';
import { card, handValue } from '$features/cards/deck';
import { FLIP_MS, dealtInEurope, destinations, homeNotice, sailNotice, timing } from './europe';
import { PASSAGE_FARE } from './reducer';

beforeEach(resetSequence);

const LAYOUT = { bottom: 2, top: 2, left: 1, right: 1 };
const seatAndCommission = (seat: string) => [event('seat/taken', { seat, uid: `table:${seat}` }), event('explorer/commissioned', { seat, specialties: [] })];
const table = () => [created('ABCDE', LAYOUT, 1234), ...seatAndCommission('bottom-1'), ...seatAndCommission('top-1')];

describe('the cards dealt face down into the row', () => {
  it('at the game\'s start only the first turn\'s draw lies face down: the hand dealt is shown under the roll', () => {
    const setup = table();
    const before = reduce(setup);
    const after = reduce([...setup, event('game/started', {})]);
    const first = after.turn!.current;
    const hand = after.explorers.find((e) => e.seat === first)!.hand;
    expect(hand).toHaveLength(6);
    expect(dealtInEurope(before, after)).toEqual({ seat: first, ids: [hand[5]] });
    // Play beginning deals nothing more, and a game only just loaded deals nothing at all.
    expect(dealtInEurope(after, reduce([...setup, event('game/started', {}), event('game/begun', {})]))).toBeNull();
    expect(dealtInEurope(reduce([]), after)).toBeNull();
  });
  it('each turn in Europe deals its card to the seat whose turn it is, and to no other', () => {
    const started = [...table(), event('game/started', {}), event('game/begun', {})];
    const s = reduce(started);
    const first = s.turn!.current;
    const next = reduce([...started, event('turn/ended', { seat: first })]);
    const second = next.turn!.current;
    expect(second).not.toBe(first);
    expect(dealtInEurope(s, next)).toEqual({ seat: second, ids: [next.explorers.find((e) => e.seat === second)!.hand.at(-1)] });
  });
  it('a hand over the limit is dealt its card only once the discard has made room', () => {
    // Seed 1234: turns pass until a seat opens its turn over the limit.
    let events = [...table(), event('game/started', {}), event('game/begun', {})];
    let s = reduce(events);
    for (let i = 0; i < 12 && s.turn!.phase !== 'discard'; i++) {
      events = [...events, event('turn/ended', { seat: s.turn!.current })];
      const next = reduce(events);
      if (next.turn!.phase === 'discard') expect(dealtInEurope(s, next)).toBeNull();
      s = next;
    }
    expect(s.turn!.phase).toBe('discard');
    const seat = s.turn!.current;
    const hand = s.explorers.find((e) => e.seat === seat)!.hand;
    const after = reduce([...events, event('cards/discarded', { seat, cardIds: [hand[0]] })]);
    expect(after.turn!.phase).toBe('act');
    expect(dealtInEurope(s, after)).toEqual({ seat, ids: [after.explorers.find((e) => e.seat === seat)!.hand.at(-1)] });
  });
  it('nothing is dealt to an explorer who has sailed', () => {
    const started = [...table(), event('game/started', {}), event('game/begun', {})];
    const s = reduce(started);
    const first = s.turn!.current;
    const ticket = s.explorers.find((e) => e.seat === first)!.hand.find((id) => card(id).donation.kind === 'ticket')!;
    const d = card(ticket).donation as { port: string };
    const sailed = reduce([...started, event('voyage/booked', { seat: first, port: d.port, ticketCardId: ticket })]);
    expect(sailed.diagnostics).toEqual([]);
    expect(dealtInEurope(s, sailed)).toBeNull();
  });
});

describe('where a hand may sail', () => {
  it('free to each port a ticket is held for, in the hand\'s order, and elsewhere for the fare when the money covers it', () => {
    const s = reduce([...table(), event('game/started', {}), event('game/begun', {})]);
    const first = s.explorers.find((e) => e.seat === s.turn!.current)!;
    // Seed 1234 deals the first player $400 with free tickets to Zanzibar and Durban.
    const poor = destinations(first.hand, handValue(first.hand), PASSAGE_FARE);
    expect(poor.free.map((f) => f.name)).toEqual(['Zanzibar', 'Durban']);
    expect(poor.elsewhere).toEqual({ fare: 500, affordable: false });
    expect(destinations(first.hand, 500, PASSAGE_FARE).elsewhere.affordable).toBe(true);
    expect(destinations([], 0, PASSAGE_FARE)).toEqual({ free: [], elsewhere: { fare: 500, affordable: false } });
  });
  it('is told with the player\'s name, or the explorer when the seat gave none', () => {
    expect(sailNotice('Ada', 'durban')).toBe('Ada sets sail for Durban');
    expect(sailNotice(undefined, 'capetown')).toBe('The explorer sets sail for Capetown');
    expect(sailNotice('  ', 'lourenco-marques')).toBe('The explorer sets sail for Lourenço Marques');
    expect(homeNotice('Ada')).toBe('Ada sets sail for Europe');
    expect(homeNotice(null)).toBe('The explorer sets sail for Europe');
  });
});

describe('the timings as the table is set', () => {
  it('two seconds unless the page or the build says otherwise; hold keeps the thing for a scenario', () => {
    expect(timing('', 'card-flip', undefined, FLIP_MS)).toEqual({ ms: 2000, hold: false });
    expect(timing('', 'card-flip', '0', FLIP_MS)).toEqual({ ms: 0, hold: false });
    expect(timing('?card-flip=300', 'card-flip', '0', FLIP_MS)).toEqual({ ms: 300, hold: false });
    expect(timing('?card-flip=hold', 'card-flip', '0', FLIP_MS)).toEqual({ ms: 2000, hold: true });
    expect(timing('?card-flip=soon', 'card-flip', '', FLIP_MS)).toEqual({ ms: 2000, hold: false });
  });
});
