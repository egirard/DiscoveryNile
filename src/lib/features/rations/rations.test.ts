import { describe, expect, it } from 'vitest';
import { NO_PURCHASES, type Chart } from '$features/expedition/prices';
import { NO_SICKNESS } from '$lib/game/state';
import { DiceNeeded, rngScripted, withPhysical } from '$lib/game/random';
import { drink, dryDesert, feed, mealLine, hunt, huntingModifiers, rationsPerHunter, sickCarried, sicknessRound, starve, waterPerTurn, waterToCarry, type Camp } from './rations';

const chart = (p: Partial<Chart>): Chart => ({ ...NO_PURCHASES, water: 0, guideHomes: {}, ...p });
const veldt: Camp = { terrain: 'veldt', river: false, oasis: false };
const FOOT = chart({ askaris: 5, bearers: 15, food: 100 });

describe('hunting (rules §11, RQ-7)', () => {
  it('modifies the die by terrain, composites adding their parts, river or oasis once', () => {
    expect(huntingModifiers(veldt)).toEqual([]);
    expect(huntingModifiers({ terrain: 'desert', river: false, oasis: true })).toEqual([{ label: 'in desert', value: -4 }, { label: 'at an oasis', value: 2 }]);
    expect(huntingModifiers({ terrain: 'jungle-swamp', river: true, oasis: false })).toEqual([{ label: 'in swamp', value: -1 }, { label: 'in jungle', value: 1 }, { label: 'by a river', value: 2 }]);
    expect(huntingModifiers({ terrain: 'lake', river: false, oasis: false })).toEqual([{ label: 'on a lake', value: -3 }]);
  });
  it('yields 0, 1, 2 or 3 rations per hunter by the modified total', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(rationsPerHunter)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('rolls one die on the hunting stream and applies it to the explorer and every askari; a zoologist adds one for himself', () => {
    const r = hunt(rngScripted(1, { hunting: [4] }), veldt, 5, false);
    expect(r.result).toEqual({ rolls: [{ label: 'hunting', value: 4 }], modifiers: [], total: 4, needed: '2 / 4 / 6 for one, two, three per hunter', perHunter: 2, explorerShare: 2, game: 12 });
    const zoo = hunt(rngScripted(1, { hunting: [5] }), veldt, 5, true);
    expect(zoo.result.game).toBe(2 * 5 + 3);
    const desert = hunt(rngScripted(1, { hunting: [6] }), { terrain: 'desert', river: false, oasis: false }, 2, false);
    expect(desert.result).toMatchObject({ total: 2, game: 3 });
  });
});

describe('the meal', () => {
  it('feeds the men from the game first, then the stores; surplus game is wasted', () => {
    const m = feed(FOOT, NO_SICKNESS, veldt, 12);
    expect(m).toMatchObject({ men: 21, fromGame: 12, fromStore: 9, hungryMen: 0 });
    expect(m.chart.food).toBe(91);
    expect(m.summary).toBe('12 rations bagged, 21 men ate (9 from the stores, 91 left)');
    expect(feed(FOOT, NO_SICKNESS, veldt, 40).chart.food).toBe(100);
  });
  it('is told in the hunt\'s answered line: the food from the hunt, from the stores, and what is left (prompt 104)', () => {
    expect(mealLine(12, feed(FOOT, NO_SICKNESS, veldt, 12))).toBe('12 food from the hunt, 9 from stores, 91 left');
    expect(mealLine(0, feed(FOOT, NO_SICKNESS, veldt, 0))).toBe('Nothing from the hunt, 21 from stores, 79 left');
    expect(mealLine(40, feed(FOOT, NO_SICKNESS, veldt, 40))).toBe('40 food from the hunt, 0 from stores, 100 left');
  });
  it('horses eat four rations each in the desert', () => {
    const mounted = chart({ horses: 3, askaris: 2, bearers: 1, food: 30 });
    const m = feed(mounted, NO_SICKNESS, { terrain: 'desert', river: false, oasis: false }, 0);
    expect(m).toMatchObject({ men: 4, forHorses: 12, hungryMen: 0, hungryHorses: 0 });
    expect(m.chart.food).toBe(14);
    expect(feed(mounted, NO_SICKNESS, veldt, 0).chart.food).toBe(26);
  });
  it('shoots horses, then camels, for ten rations each before anyone goes hungry', () => {
    const short = chart({ horses: 1, camels: 1, askaris: 4, bearers: 10, food: 3 });
    const m = feed(short, NO_SICKNESS, veldt, 0);
    expect(m.shot).toEqual({ horses: 1, camels: 1 });
    expect(m.chart).toMatchObject({ horses: 0, camels: 0, food: 23 - 15 });
    expect(m.summary).toBe('no game, 15 men ate (15 from the stores, 8 left), shot for food: 1 horse and 1 camel');
    const starving = feed(chart({ askaris: 4, bearers: 10, food: 3 }), NO_SICKNESS, veldt, 0);
    expect(starving).toMatchObject({ hungryMen: 12 });
    expect(starving.chart.food).toBe(0);
    expect(starving.summary).toContain('12 men go hungry');
  });
});

describe('water in the desert (rules §5, §11)', () => {
  const dry: Camp = { terrain: 'desert', river: false, oasis: false };
  const caravan = chart({ askaris: 2, bearers: 10, camels: 3, food: 40, water: 30 });
  it('is only needed in a dry desert hex and costs one per man and four per animal', () => {
    expect(dryDesert(dry)).toBe(true);
    expect(dryDesert({ ...dry, river: true })).toBe(false);
    expect(dryDesert({ ...dry, oasis: true })).toBe(false);
    expect(dryDesert(veldt)).toBe(false);
    expect(waterPerTurn(caravan)).toBe(13 + 12);
    expect(drink(caravan, veldt)).toBeNull();
  });
  it('everyone drinks when there is enough', () => {
    const d = drink(caravan, dry)!;
    expect(d.chart.water).toBe(5);
    expect(d.died).toEqual({ guides: 0, bearers: 0, askaris: 0, horses: 0, camels: 0 });
    expect(d.summary).toBe('drank 25 water, 5 left');
  });
  it('short of water, guides then bearers then askaris go without and die; thirsty animals are shot for meat', () => {
    const d = drink({ ...caravan, water: 5 }, dry)!;
    expect(d.chart).toMatchObject({ askaris: 2, bearers: 2, camels: 0, water: 0, food: 70 });
    expect(d.died).toMatchObject({ bearers: 8, camels: 3 });
    expect(d.explorerThirsty).toBe(false);
    expect(d.summary).toBe('drank 5 water, 8 bearers died of thirst, 3 camels shot for want of water (30 rations)');
    const alone = drink({ ...caravan, water: 0 }, dry)!;
    expect(alone.explorerThirsty).toBe(true);
    expect(alone.summary).toContain('the explorer is struck down by thirst');
  });
});

describe('starvation and desertion (rules §11)', () => {
  const sick0 = NO_SICKNESS;
  it('bearers go hungry first, then guides, askaris and the explorer; the unguarded desert', () => {
    const r = starve(chart({ askaris: 3, bearers: 10, food: 0 }), sick0, 9);
    expect(r.deserted).toEqual({ guides: 0, bearers: 6, askaris: 0 });
    expect(r.starving).toEqual({ guides: 0, bearers: 3, askaris: 0, explorer: false });
    expect(r.chart.bearers).toBe(4);
    expect(r.summary).toBe('6 bearers desert; 3 bearers go hungry');
    const all = starve(chart({ askaris: 2, guides: 1, bearers: 2, muskets: 2, food: 0 }), sick0, 6);
    expect(all.deserted).toEqual({ guides: 1, bearers: 2, askaris: 2 });
    expect(all.chart).toMatchObject({ guides: 0, askaris: 0, bearers: 0, muskets: 0 });
    expect(all.starving.explorer).toBe(true);
    expect(all.summary).toBe('1 guide, 2 bearers, 2 askaris desert; the explorer goes hungry');
  });
  it('the sick cannot desert', () => {
    const r = starve(chart({ askaris: 0, bearers: 4, food: 0 }), { ...sick0, bearers: 3 }, 4);
    expect(r.deserted.bearers).toBe(1);
    expect(r.starving.bearers).toBe(3);
  });
});

describe('sickness rolls', () => {
  it('starving men fall sick on 4–6; the sick recover on 1 or less and die on 5 or more, +3 starving, −1 with a doctor', () => {
    const starving = { guides: 0, bearers: 3, askaris: 0, explorer: false };
    const fell = sicknessRound(rngScripted(1, { sickness: [4, 5, 3] }), chart({ bearers: 3 }), NO_SICKNESS, starving, false);
    expect(fell.sick.bearers).toBe(2);
    expect(fell.summary).toBe('2 starving bearers fall sick');
    const sickOnes = sicknessRound(rngScripted(1, { sickness: [1, 2, 3] }), chart({ bearers: 3 }), { ...NO_SICKNESS, bearers: 3 }, starving, false);
    expect(sickOnes.died.bearers).toBe(2); // 2 + 3 and 3 + 3 are 5 or more; 1 + 3 = 4 lingers
    expect(sickOnes.sick.bearers).toBe(1);
    expect(sickOnes.chart.bearers).toBe(1);
    const fed = { guides: 0, bearers: 0, askaris: 0, explorer: false };
    const doctored = sicknessRound(rngScripted(1, { sickness: [2, 5] }), chart({ bearers: 2 }), { ...NO_SICKNESS, bearers: 2 }, fed, true);
    expect(doctored.summary).toBe('1 bearer recovers'); // 2 − 1 recovers; 5 − 1 = 4 lingers
    const explorer = sicknessRound(rngScripted(1, { sickness: [5] }), chart({}), { ...NO_SICKNESS, explorer: true }, fed, false);
    expect(explorer.explorerDied).toBe(true);
  });
  it('with physical dice asks for a die a man by the bunch, type by type, to be thrown as the player likes (prompt 75)', () => {
    const fed = { guides: 0, bearers: 0, askaris: 0, explorer: false };
    const asked = (run: () => unknown): DiceNeeded => {
      try {
        run();
      } catch (e) {
        if (e instanceof DiceNeeded) return e;
        throw e;
      }
      throw new Error('no dice were asked for');
    };
    const physical = (sickness: number[]) => withPhysical(rngScripted(1, { sickness }), true);
    const sick = { ...NO_SICKNESS, bearers: 3, askaris: 2 };
    const men = chart({ bearers: 5, askaris: 4 });
    const bearers = asked(() => sicknessRound(physical([]), men, sick, fed, false));
    expect(bearers).toMatchObject({ stream: 'sickness', count: 3, at: 0, ask: { what: 'Sick bearers: a die each', hint: '1 recovers, 5 or 6 dies', parts: true } });
    const askaris = asked(() => sicknessRound(physical([1, 3, 6]), men, sick, fed, false));
    expect(askaris).toMatchObject({ count: 2, at: 3, ask: { what: 'Sick askaris: a die each', parts: true } });
    // All in: the dice are read as they always were, a die a man in order.
    const done = sicknessRound(physical([1, 3, 6, 5, 2]), men, sick, fed, false);
    expect(done.summary).toBe('1 bearer recovers, 1 bearer dies of sickness, 1 askari dies of sickness');
    expect(done.rolls.map((r) => r.label)).toEqual(['sick bearer', 'sick bearer', 'sick bearer', 'sick askari', 'sick askari']);
    // One man is one die, asked for as before; the starving sick are thrown for apart from the fed, the well starving last.
    expect(asked(() => sicknessRound(physical([]), men, { ...NO_SICKNESS, askaris: 1 }, fed, false))).toMatchObject({ count: 1, ask: { what: 'Does the sick askari recover? Roll a D6' } });
    const hungry = { guides: 0, bearers: 4, askaris: 0, explorer: false };
    expect(asked(() => sicknessRound(physical([]), men, sick, hungry, false)).ask).toMatchObject({ what: 'Sick bearers: a die each', hint: 'none can recover, 2+ dies (starving too)' });
    expect(asked(() => sicknessRound(physical([]), men, sick, { ...hungry, bearers: 2 }, false)).ask.what).toBe('Sick bearers who starve: a die each');
    expect(asked(() => sicknessRound(physical([6, 6, 6, 3, 3]), men, sick, hungry, false))).toMatchObject({ count: 1, ask: { what: 'Does the starving bearer fall sick? Roll a D6', hint: '4+ and he does' } });
  });
  it('sick men must be carried or the expedition halts', () => {
    expect(sickCarried(chart({ bearers: 4 }), { ...NO_SICKNESS, bearers: 3 })).toEqual({ sickMen: 3, carriers: 0, halted: true });
    expect(sickCarried(chart({ bearers: 6 }), { ...NO_SICKNESS, bearers: 2 })).toMatchObject({ carriers: 2, halted: false });
    expect(sickCarried(chart({ horses: 3 }), { ...NO_SICKNESS, askaris: 2, explorer: true })).toMatchObject({ sickMen: 3, carriers: 3, halted: false });
    expect(sickCarried(chart({ canoes: 1 }), { ...NO_SICKNESS, bearers: 5 }).halted).toBe(false);
  });
});

describe('the water carried wherever there is water (prompt 60)', () => {
  const chart = (c: Partial<Chart>): Chart => ({ ...NO_PURCHASES, water: 0, guideHomes: {}, ...c } as Chart);
  it('is the slack of the load, four units a ration, counting specimens and the sick', () => {
    // Ten bearers, three camels (one bearer leads them): nine at 10 and three at 20 carry 150; 30 rations leave 120, 30 water.
    expect(waterToCarry(chart({ bearers: 10, askaris: 2, camels: 3, food: 30 }), NO_SICKNESS)).toBe(30);
    expect(waterToCarry(chart({ bearers: 10, camels: 3, food: 30, gifts: 10, muskets: 2 }), NO_SICKNESS)).toBe(27);
    expect(waterToCarry(chart({ bearers: 10, camels: 3, food: 30 }), NO_SICKNESS, 6)).toBe(28); // specimens a ration each
    expect(waterToCarry(chart({ bearers: 10, camels: 3, food: 30 }), { ...NO_SICKNESS, bearers: 1 })).toBe(22); // a sick bearer carries nothing (140 carried) and is carried (20): 120 − 30 = 90
    expect(waterToCarry(chart({ bearers: 10, camels: 3, food: 30 }), { ...NO_SICKNESS, explorer: true })).toBe(25);
    expect(waterToCarry(chart({ bearers: 10, camels: 3, food: 30, water: 99 }), NO_SICKNESS)).toBe(30); // whatever was carried before
    // Rounded down to whole rations; never below none.
    expect(waterToCarry(chart({ bearers: 1, food: 7 }), NO_SICKNESS)).toBe(0);
    expect(waterToCarry(chart({ bearers: 1, food: 6 }), NO_SICKNESS)).toBe(1);
    expect(waterToCarry(chart({ bearers: 1, food: 20 }), NO_SICKNESS)).toBe(0);
  });
  it('keeps a mounted expedition mounted: the room is the animals\' when everyone rides', () => {
    // The explorer and two bearers on three camels, two more camels led: 3 × 5 + 2 × 20 = 55 units; 15 rations leave 40, ten water.
    const riders = chart({ bearers: 2, camels: 5, food: 15 });
    expect(waterToCarry(riders, NO_SICKNESS)).toBe(10);
    // Too much food to ride with: the expedition walks, and the water fills what the bearers and led camels carry on foot.
    expect(waterToCarry(chart({ bearers: 2, camels: 5, food: 60 }), NO_SICKNESS)).toBe(10); // on foot the two bearers lead the five camels, 100 units: 60 food leave 40
  });
  it('is none when the bearers cannot even carry the canoes overland', () => {
    expect(waterToCarry(chart({ bearers: 5, canoes: 1 }), NO_SICKNESS)).toBe(0);
    expect(waterToCarry(chart({ bearers: 9, canoes: 1 }), NO_SICKNESS)).toBe(2); // one free bearer: 10 units
  });
});
