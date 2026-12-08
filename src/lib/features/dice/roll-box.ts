// The box beside the hex (PROMPTS.md, prompts 108, 112 and 113). While an expedition's step, or its meeting with the
// natives, is held for dice, what the die is for stands on the board beside the hex it concerns, in a column: the
// ask's words, what the player wants to roll, and for a single die the faces 1 to 6 with what each would mean (the
// lost check, the terrain table, what the jungle hides, the cataract, whether they attack). The dice in, the column
// keeps them: the row thrown is marked, or the dice and their sum are written out, for up to four seconds, while
// the next ask opens its own column beside it. The direction dice are not in the box: the board plays those out.
// This module is the pure part: the column an ask opens, and the column a change of the game answered.
import type { GameState, RollRecord } from '$lib/game/state';
import type { SeatId } from '$lib/tabletop/seats';
import { allRecords } from '$lib/game/sources';
import { capital, desertBeside, mixedRows, randomRows, terrainLookup, terrainName, type TableRow } from '$features/map/generate';
import { answersOf, directionAsked, steppingInto } from '$features/map/reveal';
import type { HexId } from '$features/map/hex';

/** How long a column stays once its dice are in. */
export const ROLL_BOX_MS = 4000;
/** How long the place an answered column slid out of stays blank before the next ask fades in there (prompt 114). */
export const ROLL_SLIDE_MS = 1000;

/** The asks of the terrain table and of its second die (generate.ts). */
export const TABLE_ASK = 'Terrain in the new hex: Roll a D6';
export const MIXED_ASKS = ['Jungle alone? Roll a D6', 'Jungle too? Roll a D6'];
/** The events whose dice concern a hex on the board: the step into it, and the meeting with its natives. */
const BOX_EVENTS = ['expedition/moved', 'natives/policy'];

export interface BoxRow {
  face: number;
  text: string;
  /** Why the face does not give what the table prints: "no desert next to jungle". */
  note?: string;
  /** Another die follows this face. */
  again?: true;
}
export interface BoxColumn {
  key: string;
  /** The ask's opening: "Lost? Roll a D6". */
  heading: string;
  /** What the player wants to roll, or how the dice are reckoned. */
  hint: string | null;
  /** One die: what each face means. Null for a throw of several dice, which the hint describes. */
  rows: BoxRow[] | null;
  count: number;
  /** The dice thrown, once they are. */
  rolled: number[] | null;
  /** What they meant: "3 × 4 × 2 + 100 = 124 => 12,400 ft: not recorded". */
  result: string | null;
}
export interface Boxed {
  hex: HexId;
  seat: SeatId;
  column: BoxColumn;
}

const asked = (prompt: string): string => prompt.split(' (already')[0];
const terrainRow = (r: TableRow): BoxRow => ({ face: r.face, text: capital(terrainName(r.terrain)), ...(r.note ? { note: r.note } : {}), ...(r.again ? { again: true as const } : {}) });
/** A face's meaning as a row reads it: the verdict, without the sum that led to it. */
const verdict = (result: string): string => (result.includes('=>') ? result.slice(result.lastIndexOf('=>') + 2) : result).trim();
export const isTableAsk = (heading: string): boolean => heading === TABLE_ASK;
export const isMixedAsk = (heading: string): boolean => MIXED_ASKS.includes(heading);

/** The hex a held event's dice concern: the hex stepped into, or the hex where the natives are met. */
function hexOf(state: GameState): HexId | null {
  const held = state.awaiting;
  if (!held || !BOX_EVENTS.includes(held.event.type)) return null;
  // The evening's dice of a step that ends the turn (the hunt, the sick) concern the camp, not the hex.
  if (held.stream === 'hunting' || held.stream === 'sickness') return null;
  const into = steppingInto(held);
  if (into) return into;
  const at = state.explorers.find((e) => e.seat === held.seat)?.location;
  return at?.kind === 'hex' ? (at.hex as HexId) : null;
}

/** The column the ask now standing opens, with the hex it stands beside; null for a direction die, a throw in parts, or dice that concern no hex. */
export function pendingColumn(state: GameState): Boxed | null {
  const held = state.awaiting;
  const hex = hexOf(state);
  if (!held || !hex || held.parts || directionAsked(held)) return null;
  const words = asked(held.prompt);
  const cut = words.indexOf('; ');
  const heading = cut < 0 ? words : words.slice(0, cut);
  const hint = cut < 0 ? null : words.slice(cut + 2);
  let rows: BoxRow[] | null = null;
  if (held.count === 1) {
    if (isTableAsk(heading)) rows = randomRows(hex, terrainLookup(state.map)).map(terrainRow);
    else if (held.faces) rows = held.faces.map((f, i) => ({ face: i + 1, text: verdict(f) }));
  }
  // The table's small print is its rows.
  return { hex, seat: held.seat, column: { key: `${held.event.id}:${held.rolled.length}`, heading, hint: isTableAsk(heading) ? null : hint, rows, count: held.count, rolled: null, result: null } };
}

/**
 * The column a change of the game answered: the ask that stood before it, with the dice thrown for it and what they
 * meant. Null while the same ask still stands (a throw coming in parts), or when none stood.
 */
export function answeredColumn(before: GameState, after: GameState): Boxed | null {
  const was = pendingColumn(before);
  const held = before.awaiting;
  if (!was || !held) return null;
  const still = after.awaiting && after.awaiting.event.id === held.event.id ? after.awaiting : null;
  if (still && still.rolled.length === held.rolled.length) return null;
  if (!still && after.awaiting) return null; // another event's dice: nothing of this ask's was thrown
  const words = asked(held.prompt);
  const answers = still ? answersOf(still) : allRecords(after).slice(allRecords(before).length).flatMap((r: RollRecord) => r.asks ?? []);
  const answer = [...answers].reverse().find((a) => asked(a.prompt) === words);
  const rolled = answer?.values ?? still?.rolled[held.rolled.length]?.values ?? null;
  if (!rolled) return null;
  return { ...was, column: { ...was.column, rolled, result: answer?.result ?? null } };
}

/**
 * The terrain table as the table's own dice decided it (no ask stood: the step was applied at once): the columns of
 * the table and of its second die, from the terrain's line the change added.
 */
export function tableDecided(before: GameState, after: GameState): Boxed[] {
  const line = allRecords(after).slice(allRecords(before).length).find((r) => r.kind === 'terrain' && r.hex && r.rolls.some((roll) => roll.label === 'random terrain'));
  if (!line) return [];
  const hex = line.hex as HexId;
  const seat = line.seat as SeatId;
  const value = (label: string) => line.rolls.find((roll) => roll.label === label)?.value ?? null;
  // The hex is mapped by now; its neighbours are as they were when the die was thrown.
  const lookup = terrainLookup(before.map);
  const rows = randomRows(hex, lookup);
  const first = value('random terrain')!;
  const out: Boxed[] = [{ hex, seat, column: { key: `${hex}:table`, heading: TABLE_ASK, hint: null, rows: rows.map(terrainRow), count: 1, rolled: [first], result: null } }];
  const basic = rows[first - 1].terrain;
  const more = mixedRows(basic, desertBeside(hex, lookup));
  const second = value('jungle composite');
  if (more && second !== null) out.push({ hex, seat, column: { key: `${hex}:mixed`, heading: basic === 'jungle' ? MIXED_ASKS[0] : MIXED_ASKS[1], hint: null, rows: more.map(terrainRow), count: 1, rolled: [second], result: null } });
  return out;
}
