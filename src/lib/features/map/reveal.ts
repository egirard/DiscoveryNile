// The terrain's direction shown on the board (PROMPTS.md, prompt 68). A blank hex takes its terrain from the
// neighbour in a direction rolled (rules §7.3), and until now only the log said which. After each direction die
// the board plays it out: the digit rolled glows on the compass, then the neighbour that way glows, then its
// terrain is copied into the hex explored; a neighbour with nothing mapped glows red and fades, and the table says
// to roll again. This module is the pure part: which steps a change of the game calls for, and the words.
import type { GameState, RollRecord } from '$lib/game/state';
import type { Asked } from '$lib/game/random';
import { allRecords } from '$lib/game/sources';
import { isLand, type Terrain } from './manifest';
import { terrainLookup } from './generate';
import { neighbour, type Direction, type HexId } from './hex';

/** One direction die played out: the hex explored, the way rolled, the neighbour there and what is mapped in it. */
export interface RevealStep {
  hex: HexId;
  direction: Direction;
  neighbour: HexId;
  /** The terrain copied, or null when nothing is mapped that way (sea, off the map, or still blank). */
  terrain: Terrain | null;
  /** The first try or the second. */
  attempt: number;
  /**
   * What the die was for (PROMPTS.md, prompt 96): the neighbour whose terrain is copied, or the way a river comes,
   * goes or rises. A river's die copies nothing: its hex glows and that is all.
   */
  kind: 'terrain' | 'river';
  /** The direction serves: something to copy that way, or somewhere for the river. Green on the board; red when not. */
  valid: boolean;
}

/** What each step shows in turn: the digit on the compass, the neighbour, then the copy or the empty hex fading. */
export type RevealPhase = 'digit' | 'hex' | 'copy' | 'empty';
export const phasesOf = (step: RevealStep): RevealPhase[] => (step.kind === 'river' ? ['digit', 'hex'] : ['digit', 'hex', step.terrain ? 'copy' : 'empty']);

/** The ask's words for the direction die (generate.ts), by which its throws are told among an event's. */
export const DIRECTION_ASK = 'Terrain in the new hex: Roll a D6 for the neighbour to copy';
/** Its second roll, when the first neighbour was empty. */
export const DIRECTION_AGAIN = 'Terrain in the new hex: Roll a D6 again';
const isDirection = (prompt: string): boolean => prompt === DIRECTION_ASK || prompt === DIRECTION_AGAIN;

/** The asks of a river's direction (rivers.ts): where it comes from, where it flows on, which way a source or an oasis lies. */
export const RIVER_ASKS = ['Where does the river come from?', 'Where does the river flow on?', 'Which way does it flow?', 'Is there an oasis?'];
const isRiverDirection = (prompt: string): boolean => RIVER_ASKS.some((a) => prompt.startsWith(a));
/** What a river's direction die meant, by its answer's words: "=> Direction 3", against "Not in", "Nothing in" or "is mapped land". */
const riverValid = (result: string): boolean => !/Not in direction|Nothing in direction|is mapped land/.test(result);

type Held = NonNullable<GameState['awaiting']>;
const isStep = (held: GameState['awaiting']): held is Held => held?.event.type === 'expedition/moved';
/** The direction dice thrown so far for a step held for dice. */
export function directionsRolled(held: GameState['awaiting']): number[] {
  return isStep(held) ? held.rolled.filter((r) => isDirection(r.prompt)).flatMap((r) => r.values) : [];
}
/** The hex a held step is entering. */
export function steppingInto(held: GameState['awaiting']): HexId | null {
  if (!isStep(held)) return null;
  const path = (held.event.payload as { path?: unknown }).path;
  return Array.isArray(path) && typeof path.at(-1) === 'string' ? (path.at(-1) as HexId) : null;
}

function stepsFor(state: GameState, hex: HexId, directions: number[], from: number): RevealStep[] {
  const lookup = terrainLookup(state.map);
  return directions.slice(from).map((d, i) => {
    const n = neighbour(hex, d as Direction);
    const terrain = isLand(n) ? (lookup(n) ?? null) : null;
    return { hex, direction: d as Direction, neighbour: n, terrain, attempt: from + i + 1, kind: 'terrain' as const, valid: terrain !== null };
  });
}

/** The asks a held step has had answered, in order: those its lines so far stand over, then those no line shows yet. */
export function answersOf(held: GameState['awaiting']): Asked[] {
  return held ? [...held.sofar.flatMap((r) => r.asks ?? []), ...(held.asked ?? [])] : [];
}
/** The river direction dice among some answers, played out from the `from`th on. */
function riverSteps(hex: HexId, answers: Asked[], from: number): RevealStep[] {
  return answers
    .filter((a) => isRiverDirection(a.prompt) && a.values.length === 1)
    .slice(from)
    .map((a, i) => ({ hex, direction: a.values[0] as Direction, neighbour: neighbour(hex, a.values[0] as Direction), terrain: null, attempt: from + i + 1, kind: 'river' as const, valid: riverValid(a.result) }));
}
const riversAnswered = (held: GameState['awaiting']): number => answersOf(held).filter((a) => isRiverDirection(a.prompt) && a.values.length === 1).length;

/**
 * The direction die the table is asking for now, if it is one (prompt 96): the hex whose six neighbours the board
 * numbers while the die is in the hand.
 */
export function directionAsked(held: GameState['awaiting']): { hex: HexId; kind: 'terrain' | 'river' } | null {
  const hex = steppingInto(held);
  if (!hex) return null;
  if (isDirection(held!.prompt.split(' (already')[0])) return { hex, kind: 'terrain' };
  return isRiverDirection(held!.prompt) ? { hex, kind: 'river' } : null;
}

/**
 * The direction dice that came between two states of the game, to be played out: those of a step held for more dice
 * (physical dice: one die at a time), and those of a step applied in full (the table's own dice: both tries at once),
 * less any already played while it was held.
 */
export function revealSteps(before: GameState, after: GameState): RevealStep[] {
  const sameEvent = before.awaiting && after.awaiting && before.awaiting.event.id === after.awaiting.event.id;
  const played = directionsRolled(before.awaiting).length;
  const rivers = riversAnswered(before.awaiting);
  if (isStep(after.awaiting)) {
    const hex = steppingInto(after.awaiting);
    return hex ? [...stepsFor(after, hex, directionsRolled(after.awaiting), sameEvent ? played : 0), ...riverSteps(hex, answersOf(after.awaiting), sameEvent ? rivers : 0)] : [];
  }
  const wasHere = (hex: string | undefined) => isStep(before.awaiting) && steppingInto(before.awaiting) === hex;
  const lines = allRecords(after).slice(allRecords(before).length);
  const terrain = lines.filter((r) => r.kind === 'terrain' && r.hex).flatMap((r) => stepsFor(after, r.hex as HexId, r.rolls.filter((roll) => roll.label.startsWith('direction')).map((roll) => roll.value), wasHere(r.hex) ? played : 0));
  // A river's dice are told by the asks its lines stand over (a game with physical dice keeps them): the step's last
  // die in, the ones not yet played out while it was held.
  const hex = lines.find((r) => r.hex && (r.asks ?? []).some((a) => isRiverDirection(a.prompt)))?.hex as HexId | undefined;
  const river = hex ? riverSteps(hex, lines.filter((r) => r.hex === hex).flatMap((r) => r.asks ?? []), wasHere(hex) ? rivers : 0) : [];
  return [...terrain, ...river];
}

/** "mapped veldt: …" → veldt: the terrain a step's line so far gave its hex, shown while the step is held for more dice. */
export function mappedBy(record: RollRecord | undefined): Terrain | null {
  const m = record?.kind === 'terrain' ? /^mapped ([a-z-]+)/.exec(record.outcome) : null;
  return m ? (m[1] as Terrain) : null;
}

/** The terrain a step held for dice has already given its hex (the terrain's line among its lines so far), to draw until the step is applied. */
export function provisionalTerrain(held: GameState['awaiting']): { hex: HexId; terrain: Terrain } | null {
  const hex = steppingInto(held);
  const terrain = hex ? mappedBy(held!.sofar.find((r) => r.kind === 'terrain' && r.hex === hex)) : null;
  return hex && terrain ? { hex, terrain } : null;
}

/**
 * The direction just rolled found nothing, and the step waits for the next die: the direction, and whether it was the
 * second try (the terrain table is next) or the first (the direction is rolled again).
 */
export function emptyDirection(state: GameState): { direction: number; attempt: number } | null {
  const held = state.awaiting;
  const hex = steppingInto(held);
  if (!hex || !isDirection(held!.rolled.at(-1)?.prompt ?? '')) return null;
  const steps = stepsFor(state, hex, directionsRolled(held), 0);
  const last = steps.at(-1);
  return last && !last.terrain ? { direction: last.direction, attempt: last.attempt } : null;
}

/** What the turn's panel says once the red glow has faded. */
export function emptyText(empty: { direction: number; attempt: number }): string {
  return empty.attempt === 1 ? `Hex in direction ${empty.direction} is empty; roll again` : `Hex in direction ${empty.direction} is empty too; roll on the terrain table`;
}
