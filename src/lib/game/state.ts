import type { SeatId } from '$lib/tabletop/seats';
import type { Asked, RngState, Stream } from './random';
import type { GameEvent } from './events';
import type { CardId } from '$features/cards/deck';
import type { PortId } from '$features/map/manifest';
import type { Chart, Item, Purchases } from '$features/expedition/prices';
import type { HexId } from '$features/map/hex';
import type { Terrain } from '$features/map/manifest';
import type { Modifier, Roll } from '$features/map/generate';
import type { RiverCourse } from '$features/map/rivers';
import type { MovementBudget } from '$features/exploration/movement';

export interface SeatState {
  id: SeatId;
  uid: string | null;
  name: string | null;
}

export interface Diagnostic {
  eventId: string;
  reason: string;
}

export type Specialty = 'evangelism' | 'medicine' | 'zoology' | 'geology';

/** Where an explorer is. Grows as slices need it (hex, captivity). */
export type ExplorerLocation =
  | { kind: 'europe' }
  | { kind: 'voyage'; port: PortId } // booked passage; arrives at the start of the explorer's next turn, which is skipped
  | { kind: 'port'; port: PortId }
  /** Sailing home with the government's free passage; in Europe at the start of the explorer's next turn (rules §12). */
  | { kind: 'homeward'; port: PortId }
  | { kind: 'hex'; hex: HexId }
  /** Held prisoner by a tribe (rules §8.4): an escape roll every turn; `had` is the chart at capture, for the survival table. */
  | { kind: 'captive'; hex: HexId; tribe: number; had: Chart; goodwill: number }
  /** Out of play, dead or retired (`fate` says which); the seat may commission a new explorer. */
  | { kind: 'dead' };

/** Who in the expedition is sick (rules §10–11). Consequences of sickness arrive with slice 021. */
export interface Sickness {
  explorer: boolean;
  guides: number;
  bearers: number;
  askaris: number;
  animals: number;
}

export const NO_SICKNESS: Sickness = { explorer: false, guides: 0, bearers: 0, askaris: 0, animals: 0 };

export interface ExplorerState {
  seat: SeatId;
  specialties: Specialty[];
  location: ExplorerLocation;
  sick: Sickness;
  /** Donation cards, face up. */
  hand: CardId[];
  /** The round each card in hand was drawn in; free tickets expire at the owner's next turn. */
  drawnRound: Record<string, number>;
  /** Cards dealt or drawn that the player has not yet looked at in full (PROMPTS.md, prompt 44): shown at the seat's edge until taken (`cards/seen`) or until the seat acts. */
  unseen: CardId[];
  /** Expedition budget once passage is booked: the hand's money less the fare, until it is spent. */
  money: number;
  /** The Expedition Organization Chart, once outfitted at a port. */
  chart: Chart | null;
  /** What the outfitting bought and the budget it was bought from (PROMPTS.md, prompt 120): while the expedition stands in its port just as bought, it may be outfitted again. */
  outfit?: { budget: number; bought: Purchases };
  /** The end-of-turn hunt and meal (rules §11), shown at the rail until the explorer's next turn. */
  lastMeal: RollRecord | null;
  /** Hexes this explorer has passed through (plus the port of entry): "known" for movement and lost checks. */
  known: HexId[];
  /** The hex (or port hex) the last step was made from: where a retreat goes (rules §8.1). */
  cameFrom: HexId | null;
  /** Added to later poisoning rolls after a recovery (rules §8.5). */
  poisonBonus: number;
  /** Specimens carried back for the zoologist's and geologist's points (rules §9); each weighs a ration. */
  specimens: { zoology: number; geology: number };
  /** Points earned in the field by evangelism and medicine (rules §9), scored in Europe. */
  goodWorks: { evangelism: number; medicine: number };
  /** The unpublished hex a naturalist entered and must study for a turn per specialty before moving on. */
  research: { hex: HexId; done: ('zoology' | 'geology')[] } | null;
  /** Set when the explorer is out of play (location 'dead'): how, when, and the obituary for the rail (rules §12). */
  fate: { kind: 'died' | 'retired'; round: number; cause: string } | null;
  /** A crossing of the continent completed on this trip (rules §12, Epic Transits): its route hexes earn a bonus when published. */
  transit: Transit | null;
  /** The joint expedition this explorer travels with (rules §13), by id. */
  party: number | null;
  /**
   * The explorer has carried a load as a bearer does (Rules: Explorer Respect; RQ-20): his askaris desert one a turn
   * until a victory over natives wins their respect back.
   */
  respectLost?: boolean;
  /**
   * Water rations poured away for want of room and not yet drawn again (PROMPTS.md, prompt 61): wherever there is water
   * the chart's water is settled to the room left by the rest of the load, so when goods are taken on or carriers lost
   * the water over the room goes; this counts it, so the camp can say how much was brought and what to cache to carry it
   * again. Drawn down as water is settled upwards; never below zero.
   */
  waterShed: number;
}

/** A joint expedition (rules §13): its chart is held by the leader; it moves on the turn of its last member in order. */
export interface Party {
  id: number;
  leader: SeatId;
  members: SeatId[];
}

export interface Transit {
  crossing: 'khartoum-cape' | 'khartoum-east' | 'khartoum-west' | 'west-east';
  /** First, second, third or fourth to complete this crossing: 1, ½, ⅓ or ¼ point per route hex published. */
  order: number;
  route: HexId[];
  from: PortId;
  to: PortId;
  seat: SeatId;
}

/** A tribe discovered in play (rules §7.7), numbered as its marker. */
export interface Tribe {
  id: number;
  hex: HexId;
  warriors: number;
  /** Attitude level, starting at 0 (rules §8.6). */
  attitude: number;
  /** After a victory whose village was not found: the explorer may search again while he stays (rules §8.4). */
  pending: { by: SeatId; prisoners: number; policy: number; original: number } | null;
  /** Explorers who have negotiated with this tribe (+1 on later contacts with policies 3 and 5). */
  negotiatedBy: SeatId[];
  /** Attitude earned towards one explorer only, such as for releasing every prisoner (rules §8.6). */
  regard: Partial<Record<SeatId, number>>;
  /** Missionaries who have preached here and doctors who have treated here, once each (rules §9). */
  preachedBy: SeatId[];
  treatedBy: SeatId[];
  /** Explorers who have defeated this tribe in a fight (one point when the hex is published, rules §12). */
  defeatedBy: SeatId[];
}

/** Goods buried or hidden on a hex under one of the explorer's cache markers (rules §5, RQ-3). */
export interface Cache {
  id: number;
  hex: HexId;
  seat: SeatId;
  /** The round it was made; it may be dug up on a later turn. */
  round: number;
  contents: Partial<Record<Item, number>>;
}

/** A hex whose terrain has been determined in play. */
export interface MappedHex {
  terrain: Terrain;
  /** Seats holding a coloured marker here (visited, unpublished). */
  markers: SeatId[];
  /** The seat that published the hex (rules §12); a published hex is known to every explorer. */
  publishedBy: SeatId | null;
  /** The tribe marker on the hex, if natives were discovered. */
  tribe: number | null;
  /** Explorers who have rolled for natives here and found none (each rolls once, rules §7.7). */
  nativesCheckedBy: SeatId[];
  /** River course through the hex, if any (rules §7.4). */
  river: RiverCourse | null;
  /** Desert only: an oasis was found, and by whom it is known (rules §7.4). */
  oasis: boolean;
  oasisKnownTo: SeatId[];
  /** Recorded only over 15,000 ft (rules §7.5). */
  peakFeet: number | null;
}

/** A roll the table showed, or an action that rolled nothing (`action`): the turn's log, kept in `history` once the turn is over. */
export interface RollRecord {
  kind: 'first-player' | 'lost-check' | 'terrain' | 'water' | 'turned-back' | 'canoes' | 'disaster' | 'hunting' | 'natives' | 'reaction' | 'combat' | 'defeat' | 'captivity' | 'victory' | 'loot' | 'negotiation' | 'poison' | 'trade' | 'specialty' | 'cache' | 'published' | 'transit' | 'party' | 'action';
  seat: SeatId;
  /** Where it happened; none for an action in Europe or at sea. */
  hex?: HexId;
  /** The disaster card drawn this turn (rules §10). */
  card?: CardId;
  /** Whether the card's context matched the expedition's situation. */
  applies?: boolean;
  rolls: Roll[];
  modifiers?: Modifier[];
  total?: number;
  /** What the roll had to show, in the rules' words ("2+", "2, 3, 4", "even"), for a check read at a glance (prompt 20). */
  needed?: string;
  /** Human-readable result: 'lost', 'moved', 'mapped veldt', 'bounced: lake' … */
  outcome: string;
  /**
   * The line's part in the summary of its operation (prompt 89; docs/sample-turn-text.md): `op` names the operation
   * ("Explored c24r12", "Tribe 1, show of force"), `brief` what the line found, gained or lost, nothing when it found
   * nothing. The summary is the operation, then every brief: "Explored c24r12 => Veldt; tribe 1, 8 warriors".
   */
  op?: string;
  brief?: string;
  /** The asks the line's dice answered (prompt 81), with physical dice: each ask's words, its dice and what they meant. */
  asks?: Asked[];
  lost?: boolean;
  /** The roll for first player (prompt 28): each seat's final throw and total, the one line every seat's log holds. */
  contenders?: { seat: SeatId; values: number[]; total: number }[];
  /** The camp's line (prompt 39): everything reorganised this turn at this place, summed per action and item, so the line is written again as it grows. */
  camp?: { action: 'cache' | 'take' | 'dismiss' | 'release' | 'eat'; item: Item; count: number }[];
  /** The trading's line (prompt 41): every exchange with the chief this turn, summed per direction and item (`count` is rations for food). */
  trades?: { direction: 'buy' | 'sell'; item: Item; count: number; gifts: number; muskets?: number }[];
}

/**
 * Where the current seat is in its turn. `discard`: over the hand limit, must choose discards
 * before drawing. `natives`: in a hex with natives, a policy must be chosen (rules §8.1).
 * `spoils`: a village found after a victory, prisoners to release or keep (rules §8.4). `negotiate`: a
 * calm chief awaits the explorer's gifts (§8.5); `trade`: permission granted, prices rolled. `act`: free to
 * publish, sail or end the turn.
 */
/** `disaster`: the turn's card is drawn and shown in full, its effects applied once the player has read it (prompt 34). */
export type Phase = 'disaster' | 'discard' | 'natives' | 'spoils' | 'negotiate' | 'trade' | 'act';

export interface TurnState {
  /** Seats with explorers, clockwise from the first player. */
  order: SeatId[];
  current: SeatId;
  round: number;
  /** The agreed length of the game in rounds, or null to end by consensus (RQ-10). */
  roundLimit: number | null;
  phase: Phase;
  /** The disaster card drawn this turn and not yet faced (phase `disaster`), and the phase the turn goes on to once it is. */
  disaster: { card: CardId; then: Phase } | null;
  /** The expedition's movement is over for this turn. */
  moved: boolean;
  /** Mode and points for this turn, fixed by the first move. */
  movement: MovementBudget | null;
  /** The policy chosen towards the natives this turn (rules §8.1), once chosen. */
  policy: number | null;
  /** Trade permitted this turn: the tribe and the prices rolled (rules §8.5). */
  trade: { tribe: number; prices: Partial<Record<Item, number>> } | null;
  /** Everything that happened this turn, in order; archived to `history` when the turn ends. */
  log: RollRecord[];
}

/**
 * A turn that is over, with its log as it stood (the meal at its end included), so the table can show every turn so far
 * (PROMPTS.md, prompt 17). Round 0 holds the roll for first player, one entry per seat.
 */
export interface LoggedTurn {
  round: number;
  seat: SeatId;
  log: RollRecord[];
}

/** Points scored by a seat (rules §12): once scored they are never lost, whatever becomes of the explorer. */
export interface ScoreEntry {
  kind: 'hex' | 'tribe' | 'specimens' | 'works' | 'superlative' | 'transit';
  /** What was scored: a hex id, a tribe number, or the specialty. */
  detail: string;
  points: number;
  round: number;
}

/** A superlative discovery as published (rules §12): its rank and points at that moment (RQ-15). */
export interface SuperlativeRecord {
  kind: 'peak' | 'waterfall' | 'lake' | 'source';
  hex: HexId;
  seat: SeatId;
  /** Feet, lake hexes, or the river's length in hexes. */
  value: number;
  /** For a source: the river system (a manifest river id, or the coastal hex of an unnamed river). */
  system?: string;
  rank: number;
  points: number;
  round: number;
}

export interface DeckState {
  draw: CardId[];
  discard: CardId[];
}

/** The four-dice roll-off for first player: every attempt per seat (re-rolls on ties, RQ-1). */
export type RollOff = Record<string, number[][]>;

export interface GameState {
  gameId: string | null;
  hostUid: string | null;
  seats: SeatState[];
  explorers: ExplorerState[];
  /** Serialisable PRNG state; every die roll and shuffle advances it (docs/rules.md D-1). */
  rng: RngState | null;
  rollOff: RollOff | null;
  /** The first player is decided and the table shows the roll at every station (prompt 27); `game/begun` starts play. */
  starting: SeatId | null;
  turn: TurnState | null;
  deck: DeckState | null;
  /** Every turn played so far, oldest first; the current turn's log is in `turn`. */
  history: LoggedTurn[];
  /** Hexes mapped in play, by id. */
  map: Record<string, MappedHex>;
  /** Tribes discovered, by marker number. */
  tribes: Record<number, Tribe>;
  /** Caches left on the board, by marker number. */
  caches: Record<number, Cache>;
  /** Points scored, by seat, in the order they were scored (rules §12). */
  scores: Partial<Record<SeatId, ScoreEntry[]>>;
  /** Superlative discoveries in the order published; later ranks are measured against them. */
  superlatives: SuperlativeRecord[];
  /** Crossings of the continent completed, in order (rules §12, Epic Transits). */
  transits: Transit[];
  /** Joint expeditions on the board, by id (rules §13). */
  parties: Record<number, Party>;
  /** Seats that have voted to end the game by consensus (RQ-10); the game ends when every seat with an explorer has. */
  endVotes: SeatId[];
  /** The finished game: final standings, the winner (or winners, on a tie) and the round it ended in; null while play goes on. */
  ended: GameEnd | null;
  /** How many games have been played on this map (rules: each may start where the last left off). */
  games: number;
  /**
   * The one action that can still be taken back this turn: the last event, if it rolled no dice, drew no card and
   * ended no turn (docs/tabletop-ux.md: an undo within the same turn). `before` is the state it was applied to.
   */
  undo: { eventId: string; seat: SeatId; type: string; before: GameState } | null;
  /** The event waiting for physical dice, if any; every other event is refused until the roll is in. */
  awaiting: AwaitingDice | null;
  diagnostics: Diagnostic[];
}

/**
 * The game stands at a roll of physical dice (PROMPTS.md, prompt 18): `event` is held until the seat
 * named has rolled `count` dice, which arrive as `dice/rolled`; `rolled` lists the throws already made
 * for this same event, so the table can show them while it asks for the next.
 */
export interface AwaitingDice {
  event: GameEvent;
  seat: SeatId;
  stream: Stream;
  count: number;
  /** What the table asks, e.g. "Roll a D6 to see if you are lost; 4+ means you're okay". */
  prompt: string;
  rolled: { prompt: string; values: number[]; seat: SeatId }[];
  /** The dice of this throw already in, when it comes in parts: a throw of more dice than the tray holds (prompt 33). */
  have: number[];
  /** The rule lets the dice come in parts however few they are (`DiceAsk.parts`, prompt 75): a bunch at a throw, or one by one. */
  parts?: true;
  /** Where in the stream's script the event reads this throw (`DiceNeeded.at`). */
  at: number;
  /** The log lines the held event has made before this ask, with their verdicts (prompt 34), when the rule tells them. */
  sofar: RollRecord[];
  /** The asks already answered for the held event that no line so far accounts for (prompt 81), each with what its dice meant. */
  asked?: Asked[];
  /** For an ask of one die: what each face, 1 to 6, would mean, in the words of its answered line (prompt 113), for the box beside the hex. */
  faces?: string[];
}

export interface GameEnd {
  round: number;
  reason: 'limit' | 'consensus';
  standings: { seat: SeatId; points: number }[];
  winners: SeatId[];
}

export function initialState(): GameState {
  return { gameId: null, hostUid: null, seats: [], explorers: [], rng: null, rollOff: null, starting: null, turn: null, deck: null, history: [], map: {}, tribes: {}, caches: {}, scores: {}, superlatives: [], transits: [], parties: {}, endVotes: [], ended: null, games: 0, undo: null, awaiting: null, diagnostics: [] };
}
