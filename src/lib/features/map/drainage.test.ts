// The Drainage Basin Rule's bookkeeping (PROMPTS.md, prompts 97 and 98).
import { describe, expect, it } from 'vitest';
import type { RiverCourse } from './rivers';
import { basins, drainageCounts, spilling, type Mapped } from './drainage';
import { directionTo, neighbour, opposite, type Direction, type HexId } from './hex';
import { hexAt, isLand } from './manifest';

const course = (p: Partial<RiverCourse>): RiverCourse => ({ in: [], out: null, source: false, cataract: false, waterfallFeet: null, ...p });
const basin = (map: Mapped, river: string) => basins(map).find((b) => b.river === river)!;
/** A blank hex beside `from` (not `not`), with the direction from it back to `from`. */
function blankBeside(from: HexId, not: HexId[] = []): { hex: HexId; back: Direction } {
  for (const d of [1, 2, 3, 4, 5, 6] as Direction[]) {
    const n = neighbour(from, d);
    if (isLand(n) && hexAt(n)!.terrain === null && !not.includes(n)) return { hex: n, back: opposite(d) };
  }
  throw new Error(`no blank hex beside ${from}`);
}

describe('the hexes connected to each numbered mouth', () => {
  it('on the board as printed: the printed courses and their tributaries, and nothing for hexes beyond the edge (prompt 99)', () => {
    expect(drainageCounts({})).toEqual({
      'white-nile': { need: 35, have: 12 }, // with the Blue Nile
      niger: { need: 6, have: 5 }, // with the Benue
      ogooue: { need: 10, have: 3 },
      congo: { need: 25, have: 3 },
      cunene: { need: 10, have: 3 },
      orange: { need: 14, have: 14 }, // with the Vaal, to the mountain west of Lourenço Marques (prompt 116)
      limpopo: { need: 13, have: 2 },
      zambezi: { need: 16, have: 3 },
      rufiji: { need: 10, have: 3 }
    });
    // Every printed river still waits for the hex its last one continues into.
    expect(basins({}).every((b) => b.open)).toBe(true);
    expect(basins({}).every((b) => b.forcing.size === 0)).toBe(true);
  });
  it('counts a river mapped on from the printed end, and the lake it comes from with every hex of that lake', () => {
    // The Congo's printed end is c7r15. A hex mapped beside it whose river runs into it, coming from a lake of two hexes.
    const a = blankBeside('c7r15');
    const river: Mapped = { [a.hex]: { terrain: 'jungle', river: course({ in: [], out: a.back, source: true }) } };
    expect(basin(river, 'congo')).toMatchObject({ have: 4, open: false });
    const l1 = blankBeside(a.hex, ['c7r15']);
    const l2 = blankBeside(l1.hex, [a.hex]);
    const lake: Mapped = {
      [a.hex]: { terrain: 'jungle', river: course({ in: [directionTo(a.hex, l1.hex)!], out: a.back }) },
      [l1.hex]: { terrain: 'lake', river: null },
      [l2.hex]: { terrain: 'swamp', river: null }
    };
    const b = basin(lake, 'congo');
    expect(b.have).toBe(6);
    expect([...b.hexes]).toEqual(expect.arrayContaining([a.hex, l1.hex, l2.hex]));
    // Its end lies in water, the number is not reached, and more than six unexplored hexes lie beside: explore on.
    expect(b.open).toBe(false);
    expect(b.forcing.size).toBe(0);
  });
  it('a river coming from unexplored country keeps the system open', () => {
    const a = blankBeside('c7r15');
    const on = blankBeside(a.hex, ['c7r15']);
    const map: Mapped = { [a.hex]: { terrain: 'jungle', river: course({ in: [directionTo(a.hex, on.hex)!], out: a.back }) } };
    expect(basin(map, 'congo')).toMatchObject({ have: 4, open: true });
  });
  it('carries the river on from a lake once six unexplored hexes or fewer are left beside it', () => {
    const a = blankBeside('c7r15');
    const l = blankBeside(a.hex, ['c7r15']);
    const map: Mapped = { [a.hex]: { terrain: 'jungle', river: course({ in: [directionTo(a.hex, l.hex)!], out: a.back }) }, [l.hex]: { terrain: 'lake', river: null } };
    // Map the blank hexes beside the lake as riverless jungle until three are left.
    const beside = ([1, 2, 3, 4, 5, 6] as Direction[]).map((d) => neighbour(l.hex, d)).filter((n) => isLand(n) && hexAt(n)!.terrain === null && n !== a.hex);
    expect(beside.length).toBeGreaterThan(3);
    for (const n of beside.slice(3)) map[n] = { terrain: 'jungle', river: null };
    const b = basin(map, 'congo');
    expect(b.open).toBe(false);
    expect([...b.forcing]).toEqual([l.hex]);
    // One of them mapped with the river running out of it into the lake: the lake is fed, and forces no more.
    const x = beside[0];
    const fed: Mapped = { ...map, [x]: { terrain: 'jungle', river: course({ in: [], out: directionTo(x, l.hex)!, source: true }) } };
    expect(basin(fed, 'congo').forcing.size).toBe(0);
    expect(basin(fed, 'congo').have).toBe(b.have + 1);
  });
  it('a lake outside every basin that a river runs into and none out of sends the river on, with six unexplored hexes or fewer beside it', () => {
    // Far from any printed river: a source at c12r12 flowing into a lake beside it.
    const src: HexId = 'c12r12';
    const l = blankBeside(src);
    const map: Mapped = { [src]: { terrain: 'veldt', river: course({ in: [], out: directionTo(src, l.hex)!, source: true }) }, [l.hex]: { terrain: 'lake', river: null } };
    const beside = ([1, 2, 3, 4, 5, 6] as Direction[]).map((d) => neighbour(l.hex, d)).filter((n) => n !== src);
    expect(spilling(map).has(l.hex)).toBe(true); // five unexplored hexes beside it
    // With a river known to run out of it, no longer.
    const out = beside[0];
    const drained: Mapped = { ...map, [out]: { terrain: 'veldt', river: course({ in: [directionTo(out, l.hex)!], out: directionTo(out, l.hex) === 1 ? 4 : 1 }) } };
    expect(spilling(drained).size).toBe(0);
    // A lake no river runs into is landlocked: nothing is carried on.
    expect(spilling({ [l.hex]: { terrain: 'lake', river: null } }).size).toBe(0);
  });
});
