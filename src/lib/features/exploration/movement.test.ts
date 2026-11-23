import { describe, expect, it } from 'vitest';
import { NO_PURCHASES, type Chart } from '$features/expedition/prices';
import { budgetFor, canEnter, canoeRate, coastal, explorerLoad, modeFor, overload, passable } from './movement';
import { NO_SICKNESS } from '$lib/game/state';

const chart = (p: Partial<Chart>): Chart => ({ ...NO_PURCHASES, water: 0, guideHomes: {}, ...p });

describe('movement rates (rules §7.1)', () => {
  it('foot: two known hexes or one unknown', () => {
    expect(budgetFor('foot', chart({}))).toMatchObject({ points: 2, unknownCost: 2 });
  });
  it('mounted: four known, or two known and one unknown, or two unknown', () => {
    expect(budgetFor('mounted', chart({ horses: 4 }))).toMatchObject({ points: 4, unknownCost: 2 });
  });
  it('canoe speed by paddlers per canoe', () => {
    expect(canoeRate(8)).toEqual({ known: 4, unknown: 2 });
    expect(canoeRate(7)).toEqual({ known: 3, unknown: 1 });
    expect(canoeRate(3)).toEqual({ known: 2, unknown: 1 });
    expect(canoeRate(1)).toEqual({ known: 1, unknown: 1 });
    expect(canoeRate(0)).toEqual({ known: 1, unknown: 0 });
    expect(budgetFor('canoe', chart({ canoes: 2, bearers: 16 }))).toMatchObject({ points: 4, unknownCost: 2 });
    expect(budgetFor('canoe', chart({ canoes: 1, bearers: 0 })).unknownCost).toBe(Infinity);
  });
  it('mixes known and unknown hexes in one turn: a known hex costs one point, an unknown hex two (RQ-19, prompt 47)', () => {
    // Four to seven paddlers a canoe: three known hexes, or one unknown and one known (the row's "3 known / 1 unknown" are maxima).
    expect(budgetFor('canoe', chart({ canoes: 2, bearers: 14 }))).toMatchObject({ points: 3, unknownCost: 2 });
    expect(budgetFor('canoe', chart({ canoes: 2, bearers: 9 }))).toMatchObject({ points: 3, unknownCost: 2 });
    // Two or three paddlers: two known or one unknown, as before.
    expect(budgetFor('canoe', chart({ canoes: 2, bearers: 5 }))).toMatchObject({ points: 2, unknownCost: 2 });
    // One paddler a canoe: the one point buys the row's one unknown hex.
    expect(budgetFor('canoe', chart({ canoes: 2, bearers: 3 }))).toMatchObject({ points: 1, unknownCost: 1 });
    // The published rates stand: on foot and mounted nothing changes.
    expect(budgetFor('foot', chart({}))).toMatchObject({ points: 2, unknownCost: 2 });
    expect(budgetFor('mounted', chart({ horses: 4 }))).toMatchObject({ points: 4, unknownCost: 2 });
  });
});

describe('passability', () => {
  it('feet avoid water; horses avoid water; camels also avoid jungle; canoes avoid jungle-swamp', () => {
    expect(passable('foot', 'lake', chart({}))).toBe(false);
    expect(passable('foot', 'jungle', chart({}))).toBe(true);
    expect(passable('mounted', 'swamp', chart({ horses: 2 }))).toBe(false);
    expect(passable('mounted', 'jungle', chart({ horses: 2 }))).toBe(true);
    expect(passable('mounted', 'jungle', chart({ camels: 2 }))).toBe(false);
    expect(passable('mounted', 'jungle-mountain', chart({ camels: 2 }))).toBe(false);
    expect(passable('canoe', 'jungle-swamp', chart({ canoes: 1 }))).toBe(false);
    expect(passable('canoe', 'swamp', chart({ canoes: 1 }))).toBe(true);
    expect(passable('canoe', null, chart({ canoes: 1 }))).toBe(true);
  });
  it('knows the coast', () => {
    expect(coastal('c25r12')).toBe(true); // Mombasa
    expect(coastal('c12r12')).toBe(false);
  });
});

describe('mode of travel', () => {
  it('rides when every man has a mount and the loads are carried', () => {
    expect(modeFor(chart({ horses: 11, askaris: 4, guides: 1, bearers: 2, muskets: 1, gifts: 20, food: 50 }), false)).toBe('mounted');
    expect(modeFor(chart({ horses: 2, askaris: 4 }), false)).toBe('foot');
  });
  it('paddles when the canoes seat everyone and the move is on water, else walks', () => {
    const canoes = chart({ canoes: 2, bearers: 16, guides: 1, askaris: 6, gifts: 50, food: 125 });
    expect(modeFor(canoes, true)).toBe('canoe');
    expect(modeFor(canoes, false)).toBe('foot');
    expect(modeFor(chart({ canoes: 1, bearers: 16, askaris: 6 }), true)).toBe('foot'); // 24 men, 12 seats
  });
});

describe('the ocean shore (RQ-17, prompt 32)', () => {
  const chart = { canoes: 2, bearers: 16, guides: 0, askaris: 0, muskets: 0, gifts: 0, food: 0, horses: 0, camels: 0, water: 0 } as unknown as Parameters<typeof canEnter>[2];
  it('canoes always traverse a coastal hex, jungle-swamp included, but never an inland jungle-swamp', () => {
    expect(canEnter('canoe', 'jungle-swamp', chart, 'c20r25')).toBe(true); // the Zambezi delta west of Quilimane
    expect(canEnter('canoe', 'jungle-swamp', chart, 'c3r8')).toBe(true); // the Niger's delta beside Brass
    expect(canEnter('canoe', 'jungle-swamp', chart, 'c12r12')).toBe(false); // an inland jungle-swamp
    expect(canEnter('foot', 'jungle-swamp', chart, 'c20r25')).toBe(false); // men on foot still cannot
    expect(canEnter('canoe', 'veldt', chart, 'c21r24')).toBe(true);
  });
});

describe('the explorer carries as a bearer (Rules: Explorer Respect; RQ-20; prompt 94)', () => {
  it('carries what the bearers and animals cannot, up to ten units, and nothing when sick or when they carry it all', () => {
    // Alone with a musket and nine rations, as after an escape: he carries the ten himself.
    expect(overload(chart({ muskets: 1, food: 9 }), NO_SICKNESS)).toBeNull();
    expect(explorerLoad(chart({ muskets: 1, food: 9 }), NO_SICKNESS)).toBe(10);
    expect(overload(chart({ muskets: 1, food: 10 }), NO_SICKNESS)).toEqual({ load: 11, carry: 10 });
    expect(explorerLoad(chart({ muskets: 1, food: 10 }), NO_SICKNESS)).toBe(0);
    // Three bearers carry thirty: the explorer the four over, a specimen counted.
    expect(explorerLoad(chart({ bearers: 3, food: 30 }), NO_SICKNESS)).toBe(0);
    expect(explorerLoad(chart({ bearers: 3, food: 33 }), NO_SICKNESS, 1)).toBe(4);
    expect(explorerLoad(chart({ food: 5 }), { ...NO_SICKNESS, explorer: true })).toBe(0);
    expect(overload(chart({ food: 5 }), { ...NO_SICKNESS, explorer: true })).toEqual({ load: 5, carry: 0 });
    // He does not shoulder a canoe: fewer than eight bearers cannot move it overland.
    expect(explorerLoad(chart({ bearers: 7, canoes: 1, food: 5 }), NO_SICKNESS)).toBe(0);
  });
});

describe('the load overland (rules §4; prompt 43)', () => {
  it('is carried by the bearers and animals, or the expedition cannot move overland', () => {
    expect(overload(chart({ bearers: 3, askaris: 5, food: 100, muskets: 5 }), NO_SICKNESS)).toEqual({ load: 105, carry: 40 });
    expect(overload(chart({ bearers: 3, askaris: 5, food: 25, muskets: 5 }), NO_SICKNESS)).toBeNull();
    // Specimens weigh a ration each (rules §9).
    expect(overload(chart({ bearers: 3, food: 40 }), NO_SICKNESS, 1)).toEqual({ load: 41, carry: 40 });
    // A canoe takes eight bearers who carry nothing else; fewer bearers than canoes need cannot move overland at all.
    expect(overload(chart({ bearers: 10, canoes: 1, food: 20 }), NO_SICKNESS)).toBeNull();
    expect(overload(chart({ bearers: 7, canoes: 1, food: 0 }), NO_SICKNESS)).toEqual({ load: 0, carry: 0 });
  });
  it('counts a sick man as twenty units carried, and a sick bearer as carrying nothing (RQ-18)', () => {
    const c = chart({ bearers: 5, food: 50 });
    expect(overload(c, NO_SICKNESS)).toBeNull();
    expect(overload(c, { ...NO_SICKNESS, askaris: 1 })).toEqual({ load: 50, carry: 40 });
    expect(overload(c, { ...NO_SICKNESS, bearers: 1 })).toEqual({ load: 50, carry: 30 });
    expect(overload(chart({ bearers: 5, food: 30 }), { ...NO_SICKNESS, explorer: true })).toBeNull();
    // A led camel carries a sick man in place of its load: one bearer leads it, the other carries ten.
    expect(overload(chart({ bearers: 2, camels: 1, food: 30 }), NO_SICKNESS)).toBeNull(); // 10 + 20
    expect(overload(chart({ bearers: 2, camels: 1, food: 30 }), { ...NO_SICKNESS, guides: 1 })).toEqual({ load: 30, carry: 20 });
  });
});
