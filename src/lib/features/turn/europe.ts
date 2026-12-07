// A turn in Europe as the table plays it (PROMPTS.md, prompt 105): the hand lies in one row at the player's edge with
// its worth in a circle; a hand over the limit is trimmed a tap a card; the turn's card is dealt face down into the
// row and turns up at a tap, or by itself after two seconds; then the player sails or waits. To sail is to pick a
// destination: a port a free ticket is held for ("Durban: Free"), or any port for the fare ("Elsewhere: $500"), by
// its name in the panel or on the map; "<player> sets sail for Durban" then stands for two seconds and fades.
// This module is the pure part: which cards were just dealt, where the hand may sail, and the timings as set.
import type { GameState } from '$lib/game/state';
import { card, type CardId } from '$features/cards/deck';
import { BOARD, type PortId } from '$features/map/manifest';

/** How long a card dealt lies face down before it turns up by itself, and how long the sailing is told. */
export const FLIP_MS = 2000;
export const SAIL_NOTICE_MS = 2000;

/**
 * The cards the change from `before` to `after` dealt to the seat whose turn it is in Europe: the turn's draw (at
 * once, or after the discard that made room for it) and a card a hex published earns. These lie face down in the
 * row until turned. Null when there are none, or when the game was only just loaded.
 */
export function dealtInEurope(before: GameState, after: GameState): { seat: string; ids: CardId[] } | null {
  const turn = after.turn;
  if (!turn || before.gameId !== after.gameId) return null;
  const explorer = after.explorers.find((e) => e.seat === turn.current && e.location.kind === 'europe');
  if (!explorer) return null;
  const had = before.explorers.find((b) => b.seat === explorer.seat)?.hand ?? [];
  const ids = explorer.hand.filter((id) => !had.includes(id));
  // The game's start deals every hand and draws the first turn's card in one step: the hand dealt is shown under the
  // roll for first player, and only the draw, the last card, lies face down for the turn to begin with.
  if (!before.turn) return ids.length > DEALT ? { seat: explorer.seat, ids: ids.slice(-1) } : null;
  return ids.length ? { seat: explorer.seat, ids } : null;
}

/** Cards in the hand dealt as the game starts (rules §3). */
const DEALT = 5;

export interface Destination {
  port: PortId;
  name: string;
}

/** Where a hand may sail (rules §5): free to each port a ticket is held for, in the hand's order, and elsewhere for the fare if the money raised covers it. */
export function destinations(hand: readonly CardId[], cash: number, fare: number): { free: Destination[]; elsewhere: { fare: number; affordable: boolean } } {
  const free: Destination[] = [];
  for (const id of hand) {
    const d = card(id).donation;
    if (d.kind === 'ticket' && !free.some((f) => f.port === d.port)) free.push({ port: d.port, name: BOARD.ports[d.port].name });
  }
  return { free, elsewhere: { fare, affordable: cash >= fare } };
}

/** "Ada sets sail for Durban"; a seat taken at the table has no name, and its explorer is named instead. */
export function sailNotice(name: string | null | undefined, port: PortId): string {
  return `${name?.trim() || 'The explorer'} sets sail for ${BOARD.ports[port].name}`;
}

/** "Ada sets sail for Europe": the expedition dismissed at its port, the explorer goes home (prompt 109). */
export function homeNotice(name: string | null | undefined): string {
  return `${name?.trim() || 'The explorer'} sets sail for Europe`;
}

/**
 * A timing as the table is set: the page's `?<key>=<ms>` (`hold` keeps the thing until a scenario moves it on), else
 * the build's value, else the default. Zero is none at all: the card is dealt face up, the sailing is not told.
 */
export function timing(search: string, key: string, env: string | undefined, fallback: number): { ms: number; hold: boolean } {
  const q = new URLSearchParams(search).get(key);
  if (q === 'hold') return { ms: fallback, hold: true };
  const from = (v: string | null | undefined) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : null);
  return { ms: from(q) ?? from(env) ?? fallback, hold: false };
}
