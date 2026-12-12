// The box beside the hex (PROMPTS.md, prompts 108, 112 and 113). While an expedition's step, or its meeting with the
// natives, is held for dice, what the die is for stands on the board beside the hex it concerns, in a column: the
// ask's words, what the player wants to roll, and for a single die the faces 1 to 6 with what each would mean (the
// lost check, the terrain table, what the jungle hides, the cataract, whether they attack). The dice in, the column
// keeps them: the row thrown is marked, or the dice and their sum are written out, for up to four seconds, while
// the next ask opens its own column beside it. The direction dice have their columns too (prompt 116), beside the
// numbers the board lays around the hex, and the last result stays, dimmed, until the next takes its place.
// Every ask of a turn thrown in a hex has its column (prompt 114): the hunt, the sick, a card's dice with the rest.
// A meeting with natives opens with a column that is no die (prompt 120): how to approach them, in brief; and each
// of its asks says how many they are.
// This module is the pure part: the column an ask opens, and the column a change of the game answered.
import type { GameState, RollRecord } from '$lib/game/state';
import type { SeatId } from '$lib/tabletop/seats';
import { allRecords } from '$lib/game/sources';
import { count } from '$lib/game/random';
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
export interface BoxRow {
  face: number;
  text: string;
  /** Why the face does not give what the table prints: "no desert next to jungle". */
  note?: string;
  /** Another die follows this face. */
  again?: true;
  /** The face is not a result: nothing lies that way, and the die is thrown again or the try is lost (prompt 116). */
  invalid?: true;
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
  /** No longer the news: the column is kept, dimmed, until the next result takes its place (prompt 116). */
  dim?: boolean;
  /** The natives the ask is about, as they were met (prompt 120): "Tribe 3: 120 warriors". */
  group?: string;
  /**
   * Not a die but a choice (how to approach the natives, what to do with the village found): its rows are the
   * choices, tapped in the box or made at the player's edge, `rolled` the one made (prompts 120 and 125).
   */
  choice?: 'approach' | 'spoils';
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
/** A direction die's face that is no result: an empty neighbour to copy, or no way there for the river. */
const noResult = (face: string): boolean => /is empty|Nothing in direction|Not in direction|is mapped land/.test(face);
/** A direction face as a row reads it: "Jungle", "Nothing to copy", "Direction 3", "Nothing in direction 3: the river rises here". */
function directionRow(face: string, i: number): BoxRow {
  const copied = /^contains (.+)\.$/.exec(face);
  const text = copied ? capital(copied[1]) : /^is empty/.test(face) ? 'Nothing to copy' : verdict(face).replace(/\. Roll a D6 again\.$/, '');
  return { face: i + 1, text, ...(noResult(face) ? { invalid: true as const } : {}), ...(/Roll a D6 again/.test(face) ? { again: true as const } : {}) };
}
/** The faces of the direction die now asked for that are no result (prompt 116): struck through on the board's numbers. */
export function invalidDirections(held: GameState['awaiting']): number[] {
  if (!held || !directionAsked(held) || !held.faces) return [];
  return held.faces.flatMap((f, i) => (noResult(f) ? [i + 1] : []));
}
export const isTableAsk = (heading: string): boolean => heading === TABLE_ASK;
export const isMixedAsk = (heading: string): boolean => MIXED_ASKS.includes(heading);

/**
 * The hex a held event's dice stand beside (prompt 114: every ask of a turn): the hex stepped into, else the hex
 * the expedition is in, for the natives met there, a disaster card, the evening's hunt and the sick. Null when the
 * explorer is in no hex (the roll for first player, in Europe).
 */
function hexOf(state: GameState): HexId | null {
  const held = state.awaiting;
  if (!held) return null;
  const into = steppingInto(held);
  if (into) return into;
  const at = state.explorers.find((e) => e.seat === held.seat)?.location;
  return at && 'hex' in at ? (at.hex as HexId) : null;
}

/** The asks of a meeting with natives (reaction.ts, negotiation.ts, aftermath.ts): each reminds the player how many they are (prompt 120). */
const NATIVE_ASK = /^(Are they hostile|Do they attack|Surprised|Driven off|Do the askaris break|Do the natives break|Is the chief satisfied|3D6 added gives the gifts|Poison|Defeat|Escape|Price of|Preaching|Treatment)/;
/** "Tribe 3: 120 warriors": the natives of a hex, as they stand in the game; null when none are known there. */
export function groupAt(state: GameState, hex: HexId): string | null {
  const id = state.map[hex]?.tribe;
  const tribe = id != null ? state.tribes[id] : undefined;
  return tribe ? `Tribe ${tribe.id}: ${count(tribe.warriors, 'warrior')}` : null;
}

/** The policies towards natives (rules §8.1), in brief: the box's reminder beside the full list at the player's edge. */
export const APPROACHES = ['Defensive stand', 'Retreat', 'Show of force', 'Ignore them', 'Friendly approach'];
export const APPROACH_ASK = 'How to approach?';

/**
 * The column for the choice of a policy towards the natives in the hex (prompt 120): no die, the five policies in
 * brief with the size of the tribe, while the full list stands at the player's edge. With `chosen` it is the column
 * as answered: the policy picked is marked like a die's row.
 */
export function approachColumn(state: GameState, chosen: number | null = null): Boxed | null {
  const turn = state.turn;
  if (!turn || turn.phase !== 'natives' || state.awaiting) return null;
  const at = state.explorers.find((e) => e.seat === turn.current)?.location;
  if (!at || at.kind !== 'hex') return null;
  const hex = at.hex as HexId;
  const group = groupAt(state, hex);
  if (!group) return null;
  const rows = APPROACHES.map((text, i) => ({ face: i + 1, text }));
  return { hex, seat: turn.current as SeatId, column: { key: `approach:${hex}:${turn.round}:${turn.current}`, heading: APPROACH_ASK, hint: 'tap one here, or at your edge', rows, count: 0, rolled: chosen === null ? null : [chosen], result: null, group, choice: 'approach' } };
}

/** What may be done with a village found (rules §8.4), in brief, in the order of the full list at the player's edge. */
export const SPOILS = ['Release the prisoners', 'Keep them as bearers and loot'] as const;
export const SPOILS_CHOICES = ['release', 'keep'] as const;
export const SPOILS_ASK = 'Village found';

/**
 * The column for a village found after a victory (prompt 125): no die, the two things to do with the prisoners,
 * with how many they are. With `chosen` (1 release, 2 keep) it is the column as answered.
 */
export function spoilsColumn(state: GameState, chosen: number | null = null): Boxed | null {
  const turn = state.turn;
  if (!turn || turn.phase !== 'spoils' || state.awaiting) return null;
  const at = state.explorers.find((e) => e.seat === turn.current)?.location;
  if (!at || at.kind !== 'hex') return null;
  const hex = at.hex as HexId;
  const id = state.map[hex]?.tribe;
  const pending = id != null ? state.tribes[id]?.pending : undefined;
  if (!pending) return null;
  const rows = SPOILS.map((text, i) => ({ face: i + 1, text }));
  return { hex, seat: turn.current as SeatId, column: { key: `spoils:${hex}:${turn.round}:${turn.current}`, heading: SPOILS_ASK, hint: 'tap one here, or at your edge', rows, count: 0, rolled: chosen === null ? null : [chosen], result: null, group: `Tribe ${id}: ${count(pending.prisoners, 'prisoner')}`, choice: 'spoils' } };
}

/** The column the ask now standing opens, with the hex it stands beside; null for dice thrown in no hex. A direction die has its column too (prompt 116), what lies each way. */
export function pendingColumn(state: GameState): Boxed | null {
  const held = state.awaiting;
  const hex = hexOf(state);
  if (!held || !hex) return null;
  const words = asked(held.prompt);
  const cut = words.indexOf('; ');
  const heading = cut < 0 ? words : words.slice(0, cut);
  const hint = cut < 0 ? null : words.slice(cut + 2);
  let rows: BoxRow[] | null = null;
  if (held.count === 1) {
    if (isTableAsk(heading)) rows = randomRows(hex, terrainLookup(state.map)).map(terrainRow);
    else if (held.faces) rows = directionAsked(held) ? held.faces.map(directionRow) : held.faces.map((f, i) => ({ face: i + 1, text: verdict(f) }));
  }
  // The table's small print is its rows.
  const group = NATIVE_ASK.test(heading) ? groupAt(state, hex) : null;
  return { hex, seat: held.seat, column: { key: `${held.event.id}:${held.rolled.length}`, heading, hint: isTableAsk(heading) ? null : hint, rows, count: held.count, rolled: null, result: null, ...(group ? { group } : {}) } };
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
