// The random terrain table beside the hex explored (PROMPTS.md, prompt 108): the rows of the tables.
import { describe, expect, it } from 'vitest';
import { mixedRows, randomRows, type TerrainLookup } from './generate';
import { neighbour, type HexId } from './hex';
import { hexAt, isLand } from './manifest';
import { BOARD } from './manifest';

/** A blank hex of the interior with six blank neighbours of land. */
const blank = (Object.keys(BOARD.hexes) as HexId[]).find((id) => !hexAt(id)?.terrain && [1, 2, 3, 4, 5, 6].every((d) => isLand(neighbour(id, d as 1)) && !hexAt(neighbour(id, d as 1))?.terrain))!;
const beside = (terrain: string): TerrainLookup => (id) => (id === neighbour(blank, 1) ? (terrain as never) : null);

describe('the random terrain table as it stands for a hex', () => {
  it('prints desert, mountain, swamp, jungle, veldt, lake, and marks the faces that roll again', () => {
    const rows = randomRows(blank, () => null);
    expect(rows.map((r) => r.terrain)).toEqual(['desert', 'mountain', 'swamp', 'jungle', 'veldt', 'lake']);
    expect(rows.map((r) => r.again ?? false)).toEqual([false, true, true, true, false, false]);
  });
  it('gives veldt for desert beside jungle, and veldt for jungle beside desert, where swamp and mountain roll no second die', () => {
    const jungle = randomRows(blank, beside('jungle-swamp'));
    expect(jungle[0]).toEqual({ face: 1, terrain: 'veldt', note: 'no desert next to jungle' });
    expect(jungle[3]).toMatchObject({ terrain: 'jungle', again: true });
    const desert = randomRows(blank, beside('desert'));
    expect(desert[3]).toEqual({ face: 4, terrain: 'veldt', note: 'no jungle next to desert' });
    expect(desert.map((r) => r.again ?? false)).toEqual([false, false, false, false, false, false]);
  });
  it('the second die: jungle hides a mountain on 2 and a swamp on 3; a mountain or a swamp is jungled on 4', () => {
    expect(mixedRows('jungle', false)!.map((r) => r.terrain)).toEqual(['jungle', 'jungle-mountain', 'jungle-swamp', 'jungle', 'jungle', 'jungle']);
    expect(mixedRows('mountain', false)!.map((r) => r.terrain)).toEqual(['mountain', 'mountain', 'mountain', 'jungle-mountain', 'mountain', 'mountain']);
    expect(mixedRows('swamp', false)![3].terrain).toBe('jungle-swamp');
    expect(mixedRows('mountain', true)).toBeNull();
    expect(mixedRows('veldt', false)).toBeNull();
  });
});
