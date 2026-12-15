// A card drawn flies from the deck to the player who drew it (PROMPTS.md, prompts 95 and 100): in an arc, lifted off
// the table on the way and turning to face that player, face down all the way. It lands on the player's turn record
// and waits there, face down, until the player taps it (a disaster card five seconds at most, prompt 127); then it turns over and the card is shown. This module is the
// pure part: which cards a change of the game drew, and where a flying card is at each moment of its flight.
import type { GameState } from '$lib/game/state';

/** Cards that came off the deck to one seat. */
export interface Drawn {
  seat: string;
  count: number;
  /** Donations go to the hand and wait to be looked at; a disaster card is turned up at the start of a turn in Africa. */
  kind: 'donation' | 'disaster';
}

/**
 * The cards the change from `before` to `after` drew, seat by seat: the cards newly waiting to be looked at (the
 * hands dealt, the turn's draw in Europe, a card a hex published) and the disaster card a turn in Africa opens on.
 * Nothing when the game was only just loaded: cards drawn before this table looked do not fly again.
 */
export function cardsDrawn(before: GameState, after: GameState): Drawn[] {
  if (!after.deck || before.gameId !== after.gameId) return [];
  const drawn: Drawn[] = [];
  for (const e of after.explorers) {
    const had = new Set(before.explorers.find((b) => b.seat === e.seat)?.unseen ?? []);
    const count = e.unseen.filter((id) => !had.has(id)).length;
    if (count > 0) drawn.push({ seat: e.seat, count, kind: 'donation' });
  }
  const now = after.turn;
  const was = before.turn;
  if (now?.phase === 'disaster' && now.disaster && !(was?.phase === 'disaster' && was.disaster?.card === now.disaster.card && was.round === now.round && was.current === now.current))
    drawn.push({ seat: now.current, count: 1, kind: 'disaster' });
  return drawn;
}

export interface Point {
  x: number;
  y: number;
}

/** Where a flying card is: its centre, how it is turned on the table and how high it is lifted. */
export interface Pose extends Point {
  /** Degrees about the table's normal: the deck's own turn at the start, the player's facing at the end. */
  turn: number;
  /** The card's size against its size lying on the table: lifted, it is nearer the eye. */
  scale: number;
}

/** The deck lies a quarter turn round (prompt 100): a card leaves it turned so. */
export const DECK_TURN = 90;
/** How far the arc bows out from the straight line, as a part of its length, and how much the card grows at its height. */
export const BOW = 0.22;
export const LIFT = 0.3;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));

/**
 * The card at moment `t` (0 at the deck, 1 arrived) on its way from `from` to `to`: along a curve bowed to the left
 * of its heading, eased out of the deck and into the hand, turned from the deck's lie to `facing` degrees (the
 * shorter way round) by the time it lands. It stays face down: the player turns it over.
 */
export function flightPose(t: number, from: Point, to: Point, facing: number, start = DECK_TURN): Pose {
  const u = ease(Math.min(1, Math.max(0, t)));
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // The control point of the curve: the middle of the line, pushed out square to it.
  const cx = from.x + dx / 2 + dy * BOW;
  const cy = from.y + dy / 2 - dx * BOW;
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const c = u * u;
  const round = ((((facing - start) % 360) + 540) % 360) - 180;
  return { x: a * from.x + b * cx + c * to.x, y: a * from.y + b * cy + c * to.y, turn: start + round * u || 0, scale: 1 + LIFT * Math.sin(Math.PI * u) };
}

/** How long a disaster card lies face down on its player's turn record before it turns over by itself (prompt 127). */
export const REVEAL_MS = 5000;

/** How long a card tapped takes to turn over, growing into the panel that shows it (prompt 102). */
export const TURN_OVER_MS = 700;

/**
 * A card's turning over held for a scenario to look at: `?card-turn=hold` or `hold:<t>` stops it at moment t of
 * the turn (0.5 if not said) until a `card-turn:next` event on the window; else null, and it turns in its own time.
 */
export function turnSetting(search: string): number | null {
  const q = new URLSearchParams(search).get('card-turn');
  if (!q?.startsWith('hold')) return null;
  const at = Number(q.split(':')[1]);
  return Number.isFinite(at) && at >= 0 && at <= 1 ? at : 0.5;
}

/** How long a card is in the air, and how long after one card the next of the same draw leaves the deck. */
export const FLIGHT_MS = 900;
export const STAGGER_MS = 140;
/** At most this many cards fly for one draw: a hand dealt is a flurry, not a count. */
export const MOST_FLIGHTS = 6;

/**
 * The flight's length as the table is set: `?card-flight=<ms>` (0 for none; `hold` or `hold:<t>` stops every card
 * at moment t of its flight, 0.5 if not said, for a scenario to look at), else the build's `VITE_CARD_FLIGHT_MS`,
 * else `FLIGHT_MS`.
 */
export function flightSetting(search: string, env: string | undefined): { ms: number; hold: number | null } {
  const q = new URLSearchParams(search).get('card-flight');
  if (q?.startsWith('hold')) {
    const at = Number(q.split(':')[1]);
    return { ms: FLIGHT_MS, hold: Number.isFinite(at) && at >= 0 && at <= 1 ? at : 0.5 };
  }
  const ms = q !== null && q !== '' && Number.isFinite(Number(q)) ? Number(q) : env !== undefined && env !== '' && Number.isFinite(Number(env)) ? Number(env) : FLIGHT_MS;
  return { ms: Math.max(0, ms), hold: null };
}
