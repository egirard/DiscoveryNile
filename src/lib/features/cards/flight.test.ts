// A card drawn flies from the deck to the player who drew it (PROMPTS.md, prompt 95).
import { beforeEach, describe, expect, it } from 'vitest';
import { reduce } from '$lib/game/reduce';
import { created, event, resetSequence } from '$lib/game/test-fixtures';
import { DECK_TURN, FLIGHT_MS, cardsDrawn, flightPose, flightSetting, turnSetting } from './flight';

beforeEach(resetSequence);

const LAYOUT = { bottom: 2, top: 2, left: 1, right: 1 };
const seatAndCommission = (seat: string) => [event('seat/taken', { seat, uid: `table:${seat}` }), event('explorer/commissioned', { seat, specialties: [] })];

describe('which cards a change drew', () => {
  // Made within each test: the events are numbered from the sequence reset before it.
  const table = () => [created('ABCDE', LAYOUT, 1234), ...seatAndCommission('bottom-1'), ...seatAndCommission('top-1')];
  it('the hands dealt at the start fly to every seat; a game only just loaded flies nothing', () => {
    const setup = table();
    const before = reduce(setup);
    const after = reduce([...setup, event('game/started', {})]);
    const drawn = cardsDrawn(before, after);
    expect(drawn.map((d) => d.seat).sort()).toEqual(['bottom-1', 'top-1']);
    for (const d of drawn) expect(d).toMatchObject({ kind: 'donation', count: after.explorers.find((e) => e.seat === d.seat)!.unseen.length });
    expect(drawn.every((d) => d.count > 0)).toBe(true);
    // Loaded: the table's first sight of the game is of another game than the empty one it began with.
    expect(cardsDrawn(reduce([]), after)).toEqual([]);
    // Nothing drawn, nothing flies.
    expect(cardsDrawn(after, after)).toEqual([]);
  });
  it('the turn\'s draw in Europe flies to the seat that drew it, and cards taken do not fly back', () => {
    const started = [...table(), event('game/started', {}), event('game/begun', {})];
    const s = reduce(started);
    const first = s.turn!.current;
    const second = s.turn!.order.find((x) => x !== first)!;
    const seen = [...started, event('cards/seen', { seat: first }), event('cards/seen', { seat: second })];
    expect(cardsDrawn(s, reduce(seen))).toEqual([]);
    const ended = [...seen, event('turn/ended', { seat: first })];
    const next = reduce(ended);
    // The second seat's turn opens in Europe with a card drawn.
    expect(next.turn!.current).toBe(second);
    expect(cardsDrawn(reduce(seen), next)).toEqual([{ seat: second, count: 1, kind: 'donation' }]);
  });
});

describe('where a flying card is', () => {
  const from = { x: 100, y: 100 };
  const to = { x: 500, y: 400 };
  it('leaves the deck turned as the deck lies, a quarter turn, and lands turned to its player, the shorter way round', () => {
    expect(flightPose(0, from, to, 180)).toEqual({ x: 100, y: 100, turn: DECK_TURN, scale: 1 });
    const end = flightPose(1, from, to, 180);
    expect(end).toMatchObject({ x: 500, y: 400, turn: 180 });
    expect(end.scale).toBeCloseTo(1);
    expect(flightPose(1, from, to, 0).turn).toBe(0);
    // A half turn away (270° from the deck's 90°) either way round is as short: it lands at 270°, however counted.
    expect((((flightPose(1, from, to, 270).turn % 360) + 360) % 360)).toBe(270);
  });
  it('flies an arc, off the straight line and lifted at its height, face down all the way (prompt 100)', () => {
    const mid = flightPose(0.5, from, to, 0);
    // The straight line's middle is (300, 250): the arc is off it, square to the heading.
    const off = Math.hypot(mid.x - 300, mid.y - 250);
    expect(off).toBeGreaterThan(40);
    expect((mid.x - 300) * 400 + (mid.y - 250) * 300).toBeCloseTo(0);
    expect(mid.scale).toBeGreaterThan(1.25);
    expect(mid).not.toHaveProperty('flip');
  });
});

describe('how long a card flies', () => {
  it('is the address\'s, else the build\'s, else nine tenths of a second; hold stops it mid-air', () => {
    expect(flightSetting('', undefined)).toEqual({ ms: FLIGHT_MS, hold: null });
    expect(flightSetting('', '0')).toEqual({ ms: 0, hold: null });
    expect(flightSetting('?card-flight=250', '0')).toEqual({ ms: 250, hold: null });
    expect(flightSetting('?card-flight=hold', '0')).toEqual({ ms: FLIGHT_MS, hold: 0.5 });
    expect(flightSetting('?card-flight=hold:0.8', '0')).toEqual({ ms: FLIGHT_MS, hold: 0.8 });
  });
  it('a card\'s turning over is held only when the address says so', () => {
    expect(turnSetting('')).toBeNull();
    expect(turnSetting('?card-turn=hold')).toBe(0.5);
    expect(turnSetting('?card-turn=hold:0.75')).toBe(0.75);
  });
});
