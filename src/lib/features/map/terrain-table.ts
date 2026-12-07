// The random terrain table shown on the board (PROMPTS.md, prompt 108). When both directions rolled for a blank hex
// found nothing to copy, the hex's terrain is rolled on a table (rules §7.3), and until now only the ask's small
// print listed it. The table now stands beside the hex being explored: the faces 1 to 6 and what each gives this
// hex; the die thrown, its row is marked, and when that terrain rolls again (jungle may hide a mountain or a swamp,
// a mountain or a swamp may be jungled) a second table opens beside the first for the next die. This module is the
// pure part: the table as a game held for dice stands, and the table a change of the game just decided.
import type { GameState } from '$lib/game/state';
import type { SeatId } from '$lib/tabletop/seats';
import { allRecords } from '$lib/game/sources';
import { desertBeside, mixedRows, randomRows, terrainLookup, type TableRow } from './generate';
import { steppingInto } from './reveal';
import type { HexId } from './hex';

/** The asks' opening words (generate.ts). */
export const TABLE_ASK = 'Terrain in the new hex: Roll a D6;';
export const MIXED_ASKS = ['Jungle alone? Roll a D6', 'Jungle too? Roll a D6'];
const isTable = (prompt: string) => prompt.startsWith(TABLE_ASK);
const isMixed = (prompt: string) => MIXED_ASKS.some((a) => prompt.startsWith(a));

export interface TerrainTable {
  hex: HexId;
  seat: SeatId;
  rows: TableRow[];
  /** The face thrown, once it is. */
  rolled: number | null;
  /** The second table, once the first die calls for it. */
  mixed: { heading: string; rows: TableRow[]; rolled: number | null } | null;
  /** A die of the table is still to come: it stands until thrown. */
  live: boolean;
}

function build(state: GameState, hex: HexId, seat: SeatId, rolled: number | null, second: number | null): TerrainTable {
  const lookup = terrainLookup(state.map);
  const rows = randomRows(hex, lookup);
  const basic = rolled === null ? null : rows[rolled - 1].terrain;
  const more = basic ? mixedRows(basic, desertBeside(hex, lookup)) : null;
  const mixed = more ? { heading: basic === 'jungle' ? 'Jungle alone?' : 'Jungle too?', rows: more, rolled: second } : null;
  return { hex, seat, rows, rolled, mixed, live: rolled === null || (mixed !== null && second === null) };
}

/** The table of a step held for dice: asked for now, or thrown already in this step. */
export function terrainTable(state: GameState): TerrainTable | null {
  const held = state.awaiting;
  const hex = steppingInto(held);
  if (!held || !hex) return null;
  const prompt = held.prompt.split(' (already')[0];
  const thrown = (is: (p: string) => boolean) => held.rolled.find((r) => is(r.prompt) && r.values.length === 1)?.values[0] ?? null;
  const rolled = thrown(isTable);
  if (rolled === null && !isTable(prompt)) return null;
  return build(state, hex, held.seat, rolled, thrown(isMixed));
}

/** The table a change of the game decided in full: the terrain's line it added tells the dice (the table's own dice, or the last die of a held step). */
export function tableDecided(before: GameState, after: GameState): TerrainTable | null {
  const line = allRecords(after).slice(allRecords(before).length).find((r) => r.kind === 'terrain' && r.hex && r.rolls.some((roll) => roll.label === 'random terrain'));
  if (!line) return null;
  const value = (label: string) => line.rolls.find((roll) => roll.label === label)?.value ?? null;
  // The hex is mapped by now; its neighbours are as they were when the die was thrown.
  return build(before, line.hex as HexId, line.seat as SeatId, value('random terrain'), value('jungle composite'));
}
