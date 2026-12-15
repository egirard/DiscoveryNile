<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { base } from '$app/paths';
  import QRCode from 'qrcode';
  import { openGame, type Game } from '$lib/game/store';
  import type { GameState, LoggedTurn } from '$lib/game/state';
  import type { GameEvent } from '$lib/game/events';
  import { initialState } from '$lib/game/state';
  import SeatRail from '$features/seats/SeatRail.svelte';
  import { positionAlongEdge, rotationFor, seatsFor, type Seat } from '$lib/tabletop/seats';
  import { mmPerPx, pxFor, readDiagonalInches, screenGeometry, writeDiagonalInches } from '$lib/tabletop/screen';
  import OptionsPanel, { type DiceMode } from '$lib/tabletop/OptionsPanel.svelte';
  import { attachTooltips } from '$lib/ui/tooltips';
  import HexBoard from '$features/map/HexBoard.svelte';
  import ExplorerSetup from '$features/explorers/ExplorerSetup.svelte';
  import ExplorerToken from '$features/explorers/ExplorerToken.svelte';
  import { explorerAt } from '$features/explorers/reducer';
  import { colourFor } from '$features/explorers/colours';
  import { fallenAt } from '$features/explorers/fate';
  import RetirePanel from '$features/explorers/RetirePanel.svelte';
  import SplitPanel from '$features/expedition/SplitPanel.svelte';
  import GameOver from '$features/turn/GameOver.svelte';
  import { chartOf, holderOf, moverOf, partyOf } from '$features/expedition/party';
  import Card from '$features/cards/Card.svelte';
  import DonationCards from '$features/cards/DonationCards.svelte';
  import DeckStack from '$features/cards/DeckStack.svelte';
  import { drainageCounts } from '$features/map/drainage';
  import CardFlight from '$features/cards/CardFlight.svelte';
  import CardWaiting from '$features/cards/CardWaiting.svelte';
  import EuropeTurn from '$features/turn/EuropeTurn.svelte';
  import { canOutfitAgain, nothingBought } from '$features/expedition/outfit';
  import { dealtInEurope, destinations, homeNotice, sailNotice, timing, FLIP_MS, SAIL_NOTICE_MS, type Destination } from '$features/turn/europe';
  import { MOST_FLIGHTS, REVEAL_MS, STAGGER_MS, cardsDrawn, flightSetting, turnSetting, type Point as TablePoint } from '$features/cards/flight';
  import Icon from '$lib/ui/Icon.svelte';
  import TurnControls from '$features/turn/TurnControls.svelte';
  import MovePrompt from '$features/turn/MovePrompt.svelte';
  import PortPrompt from '$features/turn/PortPrompt.svelte';
  import { movePromptFor } from '$features/turn/move-prompt';
  import { card as cardOf, handValue, type CardId } from '$features/cards/deck';
  import { BOARD, type PortId } from '$features/map/manifest';
  import type { BoardToken, PortChoice } from '$features/map/HexBoard.svelte';
  import { HAND_LIMIT, PASSAGE_FARE, waterAvailable, WATER_STEP, worksOwed, portOf, explorerSeats } from '$features/turn/reducer';
  import ExpeditionChart from '$features/expedition/ExpeditionChart.svelte';
  import ChartSummary from '$features/expedition/ChartSummary.svelte';
  import EdgePanel from '$lib/tabletop/EdgePanel.svelte';
  import RollBox from '$features/dice/RollBox.svelte';
  import { approachColumn, spoilsColumn, SPOILS_CHOICES, answeredColumn, invalidDirections, isMixedAsk, isTableAsk, pendingColumn, tableDecided, ROLL_BOX_MS, ROLL_SLIDE_MS, type Boxed } from '$features/dice/roll-box';
  import DisasterCard from '$features/disasters/DisasterCard.svelte';
  import { situationOf } from '$features/disasters/draw';
  import { applies as disasterApplies } from '$features/disasters/resolve';
  import PolicyChooser from '$features/natives/PolicyChooser.svelte';
  import SpoilsChooser from '$features/natives/SpoilsChooser.svelte';
  import NegotiationPanel from '$features/natives/NegotiationPanel.svelte';
  import TradePanel from '$features/natives/TradePanel.svelte';
  import { tradedHere } from '$features/natives/trades';
  import type { Item } from '$features/expedition/prices';
  import ReorganisePanel from '$features/expedition/ReorganisePanel.svelte';
  import type { Purchases } from '$features/expedition/prices';
  import { moveTargets, researchPending, standingHex, riverKnownSoFar } from '$features/exploration/reducer';
  import RollLog from '$features/exploration/RollLog.svelte';
  import Tally from '$features/scoring/Tally.svelte';
  import { publishable, scoreOf } from '$features/scoring/score';
  import type { HexId } from '$features/map/hex';
  import { SEAT_LAYOUT } from '$lib/game/config';
  import type { Specialty } from '$lib/game/state';
  import type { SeatId } from '$lib/tabletop/seats';
  import DicePrompt from '$features/dice/DicePrompt.svelte';
  import type { RollRecord } from '$lib/game/state';
  import DiceResult from '$features/dice/DiceResult.svelte';
  import { RESULT_MS, lingerLines } from '$features/dice/linger';
  import { endsItself, outOfMoves } from '$features/turn/auto-end';
  import { directionAsked, emptyDirection, emptyText, phasesOf, provisionalTerrain, revealSteps, steppingInto, type RevealPhase, type RevealStep } from '$features/map/reveal';
  import FirstPlayerRoll from '$features/turn/FirstPlayerRoll.svelte';
  import StatusLine from '$lib/tabletop/StatusLine.svelte';
  import Dicecam from '$features/dice/Dicecam.svelte';
  import ManualDice from '$features/dice/ManualDice.svelte';
  import { readManualDice, seedOf, writeManualDice } from '$features/dice/manual';
  import RadialMenu from '$features/dice/RadialMenu.svelte';
  import type { Roll } from '$features/map/generate';
  import { consider, dieAt, gathering, inParts, lieOf, moved, rechecked, recheckText, type DicecamStatus, type EngineMessage, type Lie, type Point, type Recheck, type SeenDie, type Watch } from '$features/dice/dicecam';
  import type { DockTap } from '$features/dice/Dicecam.svelte';
  import { log as diagLog } from '$lib/diagnostics/diag';
  import { consumedRecord } from '$lib/diagnostics/dice';
  import { isPhysical, type DieSource } from '$lib/game/random';

  const layout = SEAT_LAYOUT;
  const seats = seatsFor(layout);

  let game = $state<Game | null>(null);
  let gameState = $state<GameState>(initialState());
  /** The game's events as last reduced, kept outside the state proxy (which would cache the list) for the dice corrections (prompt 37). */
  let gameEvents: GameEvent[] = [];
  let status = $state<'offline' | 'syncing' | 'synced'>('syncing');
  let qr = $state<Record<string, { url: string; image: string }>>({});
  let diagonal = $state(55);
  let viewport = $state({ w: 1920, h: 1080 });

  const k = $derived(mmPerPx(diagonal, viewport.w, viewport.h));
  const target = $derived(pxFor(12, k));
  // Everything measured in em follows the touch target, so a denser screen scales text and icons with its controls.
  const scale = $derived(target / 44);
  const qrSize = $derived(pxFor(30, k, 96));
  const railDepth = $derived(target * 2.6);

  function seatState(seat: Seat) {
    return gameState.seats.find((s) => s.id === seat.id) ?? { id: seat.id, uid: null, name: null };
  }
  // Once the game has started, a seat nobody took has no rail: the players' rails stay, the board
  // takes the edges that are free, and the piles keep to the board's corner. Before the start, and
  // again after a game ends and continues, every seat is offered.
  const shownSeats = $derived(gameState.turn ? seats.filter((s) => seatState(s).uid) : seats);
  const inset = $derived({
    top: shownSeats.some((s) => s.edge === 'top') ? railDepth : 0,
    bottom: shownSeats.some((s) => s.edge === 'bottom') ? railDepth : 0,
    left: shownSeats.some((s) => s.edge === 'left') ? railDepth : 0,
    right: shownSeats.some((s) => s.edge === 'right') ? railDepth : 0
  });
  const boardW = $derived(Math.max(200, viewport.w - inset.left - inset.right - 2 * target));
  const boardH = $derived(Math.max(200, viewport.h - inset.top - inset.bottom - 2 * target));

  async function join(seat: Seat) {
    await game?.append('seat/taken', { seat: seat.id, uid: `table:${seat.id}` });
  }
  /** Before the start a seat is given up from its rail (prompt 63): the occupant leaves, a phone's player too, and the commission goes with it. */
  async function leave(seat: Seat) {
    const uid = seatState(seat).uid;
    if (uid) await game?.append('seat/left', { uid });
  }

  async function commission(seat: Seat, specialties: Specialty[]) {
    await game?.append('explorer/commissioned', { seat: seat.id, specialties });
  }

  // The agreed length of the game (RQ-10): a hundred rounds unless changed (prompt 63; the default may move), read on a
  // button under the start control whose tap opens the chooser; null is no limit, the game ending by consensus.
  let roundLimit = $state<number | null>(100);
  let limitOpen = $state(false);
  function limitBy(by: number) {
    const next = (roundLimit ?? 0) + by;
    roundLimit = next <= 0 ? null : next;
  }
  async function start() {
    await game?.append('game/started', roundLimit ? { roundLimit } : {});
  }

  const canStart = $derived(!gameState.turn && !gameState.ended && gameState.explorers.some((e) => e.location.kind !== 'dead'));

  async function endTurn(seat: Seat) {
    await game?.append('turn/ended', { seat: seat.id });
  }

  async function discard(seat: Seat, id: CardId) {
    await game?.append('cards/discarded', { seat: seat.id, cardIds: [id] });
  }

  // Sailing (prompt 105): the ship in the seat's panel opens the port chooser on the map and lists where the hand may
  // sail; a destination named in the panel, or a port tapped on the map, books the passage at once. "Elsewhere" only
  // says the port is to be picked on the map. The sailing is then told at the seat's edge for two seconds.
  let sailingSeat = $state<string | null>(null);
  let elsewhere = $state(false);
  function toggleSailing(seat: string) {
    sailingSeat = sailingSeat === seat ? null : seat;
    elsewhere = false;
  }
  /** Money the sailing seat can put to the fare: its own hand and what the companions chosen pool. */
  const sailingCash = (seat: string) => {
    const explorer = explorerAt(gameState, seat);
    if (!explorer) return 0;
    return handValue(explorer.hand) + (sailingSeat === seat ? pooling.filter((s) => poolable.includes(s)).reduce((sum, s) => sum + handValue(explorerAt(gameState, s)!.hand), 0) : 0);
  };
  const portChoices = $derived.by((): Partial<Record<PortId, PortChoice>> | null => {
    if (!sailingSeat || gameState.turn?.current !== sailingSeat) return null;
    const explorer = explorerAt(gameState, sailingSeat);
    if (!explorer || explorer.location.kind !== 'europe') return null;
    const cash = sailingCash(sailingSeat);
    const tickets = new Set(explorer.hand.map((id) => cardOf(id).donation).filter((d) => d.kind === 'ticket').map((d) => (d as { port: PortId }).port));
    const out: Partial<Record<PortId, PortChoice>> = {};
    for (const id of Object.keys(BOARD.ports) as PortId[]) out[id] = { fare: tickets.has(id) ? 'ticket' : cash >= PASSAGE_FARE ? 'cash' : 'none', selected: false };
    return out;
  });
  // Companions in Europe chosen to pool their donations and sail along (rules §13).
  let pooling = $state<SeatId[]>([]);
  const poolable = $derived.by(() => {
    if (!sailingSeat) return [];
    return gameState.explorers.filter((e) => e.seat !== sailingSeat && e.location.kind === 'europe' && e.party === null).map((e) => e.seat);
  });
  const SAIL_NOTICE = timing(typeof location === 'undefined' ? '' : location.search, 'sail-notice', import.meta.env.VITE_SAIL_NOTICE_MS, SAIL_NOTICE_MS);
  let sailed = $state<{ seat: Seat; text: string; n: number } | null>(null);
  let sailedCount = 0;
  $effect(() => {
    const told = sailed;
    if (!told || SAIL_NOTICE.hold) return;
    const t = setTimeout(() => { if (sailed === told) sailed = null; }, SAIL_NOTICE.ms);
    return () => clearTimeout(t);
  });
  // The telling goes with the turn it belongs to.
  $effect(() => {
    if (sailed && gameState.turn?.current !== sailed.seat.id) sailed = null;
  });
  // The sailing ends the turn (prompt 106): once it has been told, the table appends the `turn/ended` the rail's
  // control would, so no end-turn control is asked for. A passage taken back meanwhile (the undo stays at the rail
  // while the telling stands) leaves the turn to be played another way. Like the turn of an expedition out of moves,
  // it is the table that ends it, not the reducer, and under the same switch (`?auto-end`, `VITE_AUTO_END_TURN`).
  let sailingOff = $state<string | null>(null);
  $effect(() => {
    const seat = sailingOff;
    if (!seat) return;
    const at = explorerAt(gameState, seat)?.location.kind;
    if (gameState.turn?.current !== seat || (at !== 'voyage' && at !== 'homeward')) {
      sailingOff = null;
      return;
    }
    if (sailed) return;
    sailingOff = null;
    const from = seats.find((s) => s.id === seat);
    if (from) void endTurn(from);
  });
  async function bookPassage(port: PortId) {
    const seat = sailingSeat;
    const explorer = seat ? explorerAt(gameState, seat) : undefined;
    if (!seat || !explorer || portChoices?.[port]?.fare === 'none') return;
    const ticket = explorer.hand.find((id) => {
      const d = cardOf(id).donation;
      return d.kind === 'ticket' && d.port === port;
    });
    const companions = pooling.filter((s) => poolable.includes(s));
    sailingSeat = null;
    elsewhere = false;
    pooling = [];
    await game?.append('voyage/booked', { seat, port, ticketCardId: ticket ?? null, ...(companions.length ? { with: companions } : {}) });
    const at = seats.find((s) => s.id === seat);
    const booked = explorerAt(gameState, seat)?.location;
    if (!at || booked?.kind !== 'voyage' || booked.port !== port) return;
    if (SAIL_NOTICE.ms > 0) sailed = { seat: at, text: sailNotice(seatState(at).name, port), n: ++sailedCount };
    if (AUTO_END_TURN) sailingOff = seat;
  }
  /** The expedition is dismissed at its port and the explorer sails home (rules §12): told, and ending the turn, like the sailing out. */
  async function sailHome(seat: Seat) {
    await game?.append('expedition/returned', { seat: seat.id });
    if (explorerAt(gameState, seat.id)?.location.kind !== 'homeward') return;
    if (SAIL_NOTICE.ms > 0) sailed = { seat, text: homeNotice(seatState(seat).name), n: ++sailedCount };
    if (AUTO_END_TURN) sailingOff = seat.id;
  }
  let splittingSeat = $state<string | null>(null);
  const splitting = $derived.by(() => {
    if (!splittingSeat || gameState.turn?.current !== splittingSeat || gameState.turn.phase !== 'act') return null;
    const seat = seats.find((s) => s.id === splittingSeat);
    const explorer = seat && explorerAt(gameState, seat.id);
    const chart = explorer && chartOf(gameState, explorer);
    if (!seat || !explorer || !partyOf(gameState, explorer) || !chart) return null;
    return { seat, chart };
  });
  /** Other explorers standing in the same hex, not yet of the same party: candidates to join forces with. */
  function joinable(seat: string) {
    const explorer = explorerAt(gameState, seat);
    const hex = explorer && standingHex(explorer);
    if (!explorer || !hex || explorer.location.kind === 'captive' || explorer.party !== null) return [];
    return gameState.explorers.filter((e) => e.seat !== seat && e.location.kind !== 'dead' && e.location.kind !== 'captive' && standingHex(e) === hex && (e.chart || chartOf(gameState, e)));
  }
  async function outfit(seat: Seat, purchases: Purchases) {
    outfitAgain = null;
    await game?.append('expedition/outfitted', { seat: seat.id, purchases });
  }

  /** The seat that has come back to its chart (prompt 120): outfitted, still in port as bought. */
  let outfitAgain = $state<string | null>(null);
  /** The seat (if any) that is outfitting right now: current, at a port, not yet outfitted, or come back to the chart while in port. */
  const outfitting = $derived.by(() => {
    const seat = seats.find((s) => s.id === gameState.turn?.current);
    const explorer = seat ? explorerAt(gameState, seat.id) : undefined;
    if (!seat || !explorer || explorer.location.kind !== 'port' || gameState.turn?.phase !== 'act') return null;
    if (!explorer.chart) return { seat, explorer, port: explorer.location.port, budget: explorer.money, bought: null };
    if (outfitAgain === seat.id && canOutfitAgain(gameState, explorer)) return { seat, explorer, port: explorer.location.port, budget: explorer.outfit!.budget, bought: explorer.outfit!.bought };
    return null;
  });
  /** A step out of port with nothing bought (prompt 120): asked about first, at the seat's edge. */
  let leavingPort = $state<{ seat: Seat; hex: HexId; port: string } | null>(null);
  $effect(() => {
    // The turn moved on, or the chart was filled after all: the question goes.
    const e = leavingPort && explorerAt(gameState, leavingPort.seat.id);
    if (leavingPort && !(gameState.turn?.current === leavingPort.seat.id && e?.location.kind === 'port' && e.chart && nothingBought(e.chart))) leavingPort = null;
  });

  const boardTokens = $derived.by((): BoardToken[] =>
    gameState.explorers.flatMap((e) => {
      const hex = standingHex(e);
      return hex ? [{ seat: e.seat, hex }] : [];
    })
  );

  const targets = $derived.by(() => {
    const explorer = gameState.turn ? explorerAt(gameState, gameState.turn.current) : undefined;
    return explorer ? moveTargets(gameState, explorer) : [];
  });
  // Once a hex is picked and its step waits for dice, the other hexes it might have stepped into no longer matter
  // (prompt 73): only the hex picked stays marked on the board until the step is applied.
  const boardTargets = $derived.by(() => {
    const picked = steppingInto(gameState.awaiting);
    return picked ? targets.filter((t) => t.hex === picked) : targets;
  });
  /** The seat choosing a policy towards natives right now. */
  // The turn's disaster card, read in full before it applies (prompt 34): at the seat's edge over a scrim, like a roll.
  const facingDisaster = $derived.by(() => {
    if (gameState.turn?.phase !== 'disaster' || !gameState.turn.disaster) return null;
    // Read and applied, the card asks for its dice (the shots at a charging rhino, card 23): until they are in the
    // game still stands at the card, but the card has been read and makes way for the dice asked for (prompt 110).
    if (gameState.awaiting) return null;
    const seat = seats.find((s) => s.id === gameState.turn!.current);
    const explorer = seat && explorerAt(gameState, seat.id);
    if (!seat || !explorer) return null;
    const situation = situationOf(gameState, explorer);
    return { seat, card: gameState.turn.disaster.card, applies: situation ? disasterApplies(cardOf(gameState.turn.disaster.card), situation) : false };
  });
  const facingNatives = $derived.by(() => {
    // The policy chosen and its dice asked for, the list has been answered: it makes way for the dice (prompt 120).
    if (gameState.turn?.phase !== 'natives' || gameState.awaiting) return null;
    const seat = seats.find((s) => s.id === gameState.turn!.current);
    const explorer = seat && explorerAt(gameState, seat.id);
    if (!seat || !explorer || explorer.location.kind !== 'hex') return null;
    const id = gameState.map[explorer.location.hex]?.tribe;
    const tribe = id != null ? gameState.tribes[id] : undefined;
    return tribe ? { seat, explorer, tribe } : null;
  });
  const dealingSpoils = $derived.by(() => {
    if (gameState.turn?.phase !== 'spoils') return null;
    const seat = seats.find((s) => s.id === gameState.turn!.current);
    const explorer = seat && explorerAt(gameState, seat.id);
    if (!seat || !explorer || explorer.location.kind !== 'hex') return null;
    const id = gameState.map[explorer.location.hex]?.tribe;
    const tribe = id != null ? gameState.tribes[id] : undefined;
    return tribe?.pending ? { seat, prisoners: tribe.pending.prisoners } : null;
  });
  const negotiating = $derived.by(() => {
    if (gameState.turn?.phase !== 'negotiate' || gameState.awaiting) return null;
    const seat = seats.find((s) => s.id === gameState.turn!.current);
    const explorer = seat && explorerAt(gameState, seat.id);
    if (!seat || !explorer || explorer.location.kind !== 'hex' || !explorer.chart) return null;
    const id = gameState.map[explorer.location.hex]?.tribe;
    const tribe = id != null ? gameState.tribes[id] : undefined;
    return tribe ? { seat, explorer, tribe } : null;
  });
  const trading = $derived.by(() => {
    if (gameState.turn?.phase !== 'trade' || !gameState.turn.trade) return null;
    const seat = seats.find((s) => s.id === gameState.turn!.current);
    const explorer = seat && explorerAt(gameState, seat.id);
    if (!seat || !explorer || !explorer.chart) return null;
    // What stands bought and sold with this chief this turn (prompt 67): until Done trading, each can be taken back.
    const hex = explorer.location.kind === 'hex' ? explorer.location.hex : null;
    const tally = (direction: 'buy' | 'sell') => Object.fromEntries(Object.keys(gameState.turn!.trade!.prices).map((item) => [item, hex ? tradedHere(gameState.turn!.log, explorer.seat, hex, direction, item as Item) : 0]));
    return { seat, explorer, prices: gameState.turn.trade.prices, bought: tally('buy'), sold: tally('sell') };
  });
  let reorganisingSeat = $state<string | null>(null);
  const reorganising = $derived.by(() => {
    if (!reorganisingSeat || gameState.turn?.current !== reorganisingSeat || gameState.turn.phase !== 'act') return null;
    const seat = seats.find((s) => s.id === reorganisingSeat);
    const explorer = seat && explorerAt(gameState, seat.id);
    const hex = explorer && standingHex(explorer);
    const chart = explorer && chartOf(gameState, explorer);
    if (!seat || !explorer || !chart || !hex || explorer.location.kind === 'captive') return null;
    // One's own caches, and anyone's in a published hex (RQ-3); this turn's shown with its goods to take back (prompt 34).
    const caches = Object.values(gameState.caches).filter((c) => c.hex === hex && (c.seat === seat.id || !!gameState.map[hex]?.publishedBy));
    // The water poured away for want of room is the chart holder's count (prompt 61): the leader's in a joint expedition.
    const holder = gameState.explorers.find((e) => e.chart === chart);
    const waterShed = holder?.waterShed ?? 0;
    // The sick are the chart holder's too (prompt 76): told at the camp beside the men they are counted among.
    return { seat, explorer: { ...explorer, chart }, sick: holder?.sick ?? explorer.sick, caches, waterHere: waterAvailable(gameState, explorer), waterShed };
  });
  // Publishing: the current seat, in Europe, opens the claim on the board; a tap on a marker hex publishes it.
  let publishingSeat = $state<string | null>(null);
  // Whether the current seat has anything reasonable left to do this turn (prompt 46): in Europe a passage it can
  // book or a hex to publish, in Africa a step to take, a study owed or an expedition to outfit. With nothing left
  // the end-turn control is a plain check mark that asks no confirmation.
  const canSailNow = $derived.by(() => {
    const t = gameState.turn;
    const explorer = t && explorerAt(gameState, t.current);
    if (!explorer || explorer.location.kind !== 'europe') return false;
    return handValue(explorer.hand) >= PASSAGE_FARE || explorer.hand.some((id) => cardOf(id).donation.kind === 'ticket');
  });
  const optionsLeft = $derived.by(() => {
    const t = gameState.turn;
    const explorer = t && explorerAt(gameState, t.current);
    if (!t || !explorer || t.phase !== 'act') return true;
    if (explorer.location.kind === 'europe') return canSailNow || publishable(gameState, t.current).length > 0;
    if (explorer.location.kind === 'port' && !holderOf(gameState, explorer).chart) return true; // the expedition is outfitted here
    if (explorer.location.kind === 'hex' || explorer.location.kind === 'port') return targets.length > 0 || (!t.moved && researchPending(explorer).length > 0);
    return false;
  });
  const publishTargets = $derived.by((): HexId[] => {
    if (!publishingSeat || gameState.turn?.current !== publishingSeat || gameState.turn.phase !== 'act') return [];
    const explorer = explorerAt(gameState, publishingSeat);
    if (!explorer || explorer.location.kind !== 'europe') return [];
    return publishable(gameState, publishingSeat as SeatId);
  });
  async function publish(hex: HexId) {
    const seat = publishingSeat;
    if (seat) await game?.append('hex/published', { seat, hex });
  }
  // Retiring: a tap on one's own explorer at the rail during one's turn asks for confirmation at the edge (rules §12).
  // The options screen: opened from the gear at the north-west or south-east corner and turned toward it.
  let options = $state<'nw' | 'se' | null>(null);

  // Physical dice (PROMPTS.md, prompts 18 and 19): the reducer holds an event at a roll and names the seat to roll;
  // the dicecam (the table's camera on a canvas, read by WebCamTool's engine loaded as a worker, docs/dicecam.md)
  // reports the tray, and two readings that agree send the throw as `dice/rolled`; a tapped face does the same.
  // The dicecam is on for the whole game, in a corner.
  const DICECAM_URL: string = import.meta.env.VITE_DICECAM_URL ? (String(import.meta.env.VITE_DICECAM_URL).startsWith('/') ? `${base}${import.meta.env.VITE_DICECAM_URL}` : String(import.meta.env.VITE_DICECAM_URL)) : '';
  const physical = $derived(isPhysical(gameState.rng));
  // Manual dice (prompt 66): a tray drawn in the dicecam's place whose taps throw dice the table makes up, sent
  // through the same messages as the engine's readings. A setting of this table's device, like the screen's size.
  let manual = $state(false);
  const diceTray = $derived(manual || Boolean(DICECAM_URL));
  const awaiting = $derived(gameState.awaiting);
  // The roll for first player at every station (prompt 27): each seat's throw as it comes while the roll is asked
  // for, then every seat's with the winner's glowing while the game is starting; `game/begun` after the pause.
  const starting = $derived(gameState.starting);
  const firstPlayerRolls = $derived.by(() => {
    const out: { seat: Seat; values: number[]; winner: boolean; decided: boolean }[] = [];
    if (starting && gameState.rollOff) {
      for (const seat of seats) {
        const values = gameState.rollOff[seat.id]?.at(-1);
        if (values) out.push({ seat, values, winner: seat.id === starting, decided: true });
      }
    } else if (awaiting?.event.type === 'game/started') {
      const latest = new Map<string, number[]>();
      for (const r of awaiting.rolled) latest.set(r.seat, r.values);
      for (const seat of seats) {
        const values = latest.get(seat.id);
        if (values && seat.id !== awaiting.seat) out.push({ seat, values, winner: false, decided: false });
      }
    }
    return out;
  });
  /** What the dice just decided (prompts 54 and 55): the hunt's meal, the natives' nerve or the fight, kept at the seat's
   *  edge for a moment after the last die is in, so the result is read before the table goes on. */
  let lingering = $state<{ seat: Seat; prompt: string; lines: RollRecord[]; explored: { hex: HexId; terrain: string | null } | null } | null>(null);
  /** How long: `?dice-result=<ms>` (`hold` keeps it until tapped), else the build's, else five seconds (prompt 79). */
  const DICE_RESULT_MS: number | null = (() => {
    const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('dice-result');
    if (q === 'hold') return null;
    if (q !== null && q !== '' && Number.isFinite(Number(q))) return Number(q);
    const env = import.meta.env.VITE_DICE_RESULT_MS;
    return env !== undefined && env !== '' && Number.isFinite(Number(env)) ? Number(env) : RESULT_MS;
  })();
  // The terrain's direction played out on the board (prompt 68): after each direction die, the digit rolled glows on
  // the compass, then the neighbour that way, then its terrain is copied into the hex explored, or an empty neighbour
  // glows red and fades. One phase at a time, a step after another; the hex keeps its blank face until its copy.
  /** How long each phase stands: `?terrain-reveal=<ms>` (`hold` waits for a `terrain-reveal:next` event on the window; 0 plays nothing), else the build's, else 700 ms. */
  const TERRAIN_REVEAL_MS: number | null = (() => {
    const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('terrain-reveal');
    if (q === 'hold') return null;
    if (q !== null && q !== '' && Number.isFinite(Number(q))) return Number(q);
    const env = import.meta.env.VITE_TERRAIN_REVEAL_MS;
    return env !== undefined && env !== '' && Number.isFinite(Number(env)) ? Number(env) : 700;
  })();
  let reveal = $state<{ step: RevealStep; phase: RevealPhase; ms: number } | null>(null);
  let revealQueue = $state<RevealStep[]>([]);
  let revealTimer: ReturnType<typeof setTimeout> | null = null;
  function playReveal(steps: RevealStep[]) {
    if (TERRAIN_REVEAL_MS === 0 || steps.length === 0) return;
    revealQueue = [...revealQueue, ...steps];
    if (!reveal) nextReveal();
  }
  /** The next phase of the step being played, or the next step, or the end. */
  function nextReveal() {
    if (revealTimer) clearTimeout(revealTimer);
    revealTimer = null;
    const phases = reveal ? phasesOf(reveal.step) : [];
    const at = reveal ? phases.indexOf(reveal.phase) : -1;
    if (reveal && at < phases.length - 1) reveal = { ...reveal, phase: phases[at + 1] };
    else if (revealQueue.length) {
      const [step, ...rest] = revealQueue;
      revealQueue = rest;
      reveal = { step, phase: 'digit', ms: TERRAIN_REVEAL_MS ?? 0 };
    } else reveal = null;
    if (reveal && TERRAIN_REVEAL_MS !== null) revealTimer = setTimeout(nextReveal, TERRAIN_REVEAL_MS);
  }
  /** The hex whose terrain is not drawn yet: its direction is still being played out (until the copy, or the last empty try). */
  // While the copy slides in the hex stays blank beneath it; a held picture of the copy (no motion) shows the terrain arrived.
  const veiledHex = $derived(reveal && (reveal.phase !== 'copy' || reveal.ms > 0) ? reveal.step.hex : null);
  /**
   * The ways out of a hex numbered on its neighbours (prompt 96): while the direction just thrown is played out (its
   * number marked, then fading as its hex glows), and before that while the table asks for the die.
   */
  const around = $derived.by(() => {
    if (reveal) return reveal.phase === 'digit' || reveal.phase === 'hex' ? { hex: reveal.step.hex, rolled: reveal.step.direction as number, leaving: reveal.phase === 'hex', ms: reveal.ms } : null;
    if (revealQueue.length) return null;
    const asked = directionAsked(gameState.awaiting);
    return asked ? { hex: asked.hex, rolled: null, leaving: false, ms: 0, invalid: invalidDirections(gameState.awaiting) } : null;
  });
  /** Where those numbers lie on the page, for the dice panel to stand clear of them. */
  let aroundRect = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  $effect(() => {
    void around?.hex;
    void viewport.w;
    void viewport.h;
    // While a direction is played out the numbers go before the glow does: the panel keeps clear of where they were
    // until the playing out is over, now that it stays to be read meanwhile (prompt 108).
    const playing = Boolean(reveal);
    void tick().then(() => {
      const boxes = [...document.querySelectorAll('[data-testid^="around-"]')].map((n) => n.getBoundingClientRect());
      if (boxes.length === 0) return void (playing ? null : (aroundRect = null));
      const x = Math.min(...boxes.map((b) => b.left));
      const y = Math.min(...boxes.map((b) => b.top));
      aroundRect = { x, y, w: Math.max(...boxes.map((b) => b.right)) - x, h: Math.max(...boxes.map((b) => b.bottom)) - y };
    });
  });
  // The box beside the hex (prompts 108, 112 and 113): a column for the ask now standing that concerns a hex (the
  // lost check, the terrain table, a cataract, the mountain's height, the natives and how they take the expedition),
  // once the directions before it have been played out; and each column answered stays up to four seconds with its
  // dice and what they meant, beside the next. The terrain table stays as long as its second die is still asked for.
  // `?roll-box=<ms>` sets the time (`hold` keeps the columns until a `roll-box:next` event on the window), else the
  // build's (`VITE_ROLL_BOX_MS=0` in the E2E build: an answered column goes at once), else four seconds.
  const ROLL_BOX = timing(typeof location === 'undefined' ? '' : location.search, 'roll-box', import.meta.env.VITE_ROLL_BOX_MS, ROLL_BOX_MS);
  // An answer that leads to another ask slides aside and the next ask fades into its place a second later (prompt
  // 114): `?roll-box-slide=<ms>` (`hold`, moved on by `roll-box-slide:next`), else `VITE_ROLL_BOX_SLIDE_MS` (0 in the E2E build: no sliding).
  const ROLL_SLIDE = timing(typeof location === 'undefined' ? '' : location.search, 'roll-box-slide', import.meta.env.VITE_ROLL_BOX_SLIDE_MS, ROLL_SLIDE_MS);
  let answeredBoxes = $state<(Boxed & { expired: boolean })[]>([]);
  // With no time to stay (the scenarios' build) a column is spent at once: only the terrain table, kept for its second die, outlives its throw.
  const BOX_SPENT = ROLL_BOX.ms === 0 && !ROLL_BOX.hold;
  // The last result stays, dimmed after its four seconds, until the next result takes its place (prompt 116).
  function keepAnswered(boxes: Boxed[]) {
    if (boxes.length === 0) return;
    const keys = boxes.map((b) => b.column.key);
    answeredBoxes = boxes.map((b) => ({ ...b, expired: BOX_SPENT }));
    if (!ROLL_BOX.hold && !BOX_SPENT) setTimeout(() => (answeredBoxes = answeredBoxes.map((a) => (keys.includes(a.column.key) ? { ...a, expired: true } : a))), ROLL_BOX.ms);
  }
  // A meeting with natives opens the box with no die at all (prompt 120): how to approach them, in brief.
  const liveBox = $derived(pendingColumn(gameState) ?? approachColumn(gameState) ?? spoilsColumn(gameState));
  /** A column answered that is no longer shown: spent at once in the scenarios' build, but for the terrain table while its second die is asked. */
  const goneBox = (a: { expired: boolean; column: { heading: string } }, live: Boxed | null) => BOX_SPENT && a.expired && !(isTableAsk(a.column.heading) && live !== null && isMixedAsk(live.column.heading));
  const rollBox = $derived.by(() => {
    const live = liveBox;
    const kept = answeredBoxes.filter((a) => (!live || a.hex === live.hex) && !goneBox(a, live));
    const at = live ?? kept[0];
    return at ? { hex: at.hex, seat: at.seat, columns: [...kept.map((a) => ({ ...a.column, dim: a.expired && !BOX_SPENT })), ...(live ? [live.column] : [])] } : null;
  });
  const rollBoxSeat = $derived(rollBox ? (seats.find((s) => s.id === rollBox.seat) ?? null) : null);
  let tableRect = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  /** The direction just rolled found nothing and another die is asked: said in the dice panel once the red glow has faded. */
  const emptyNote = $derived.by(() => {
    if (reveal || revealQueue.length) return null;
    const empty = emptyDirection(gameState);
    return empty ? emptyText(empty) : null;
  });
  // A turn that ends itself (prompt 70): an expedition in the field that has just spent its movement has only the
  // hunt left, so the table ends its turn without waiting for the end-turn control, once what the last step's dice
  // decided has had its moment at the edge and the board has finished showing the terrain's direction.
  /** `?auto-end=0|1`, else the build's (`VITE_AUTO_END_TURN=false` in the E2E build, whose scenarios end their turns by the control), else on. */
  const AUTO_END_TURN: boolean = (() => {
    const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('auto-end');
    if (q !== null && q !== '') return q !== '0' && q !== 'false' && q !== 'off';
    return import.meta.env.VITE_AUTO_END_TURN !== 'false';
  })();
  let endingItself = $state<string | null>(null);
  $effect(() => {
    if (!endingItself || lingering || reveal || revealQueue.length || gameState.awaiting) return;
    const seat = seats.find((s) => s.id === endingItself);
    endingItself = null;
    if (seat && outOfMoves(gameState) === seat.id) void endTurn(seat);
  });
  // Cards drawn fly from the deck to the player who drew them (prompts 95 and 100): each flight a card in the air,
  // face down, to that player's turn record, where it lies until the player taps it and it turns over. Until then
  // the cards it stands for wait unseen at that seat's edge. Nothing flies while the last turn's result (its hunt)
  // still stands at an edge or the board is playing out a die: the draw waits its turn.
  const CARD_FLIGHT = flightSetting(typeof location === 'undefined' ? '' : location.search, import.meta.env.VITE_CARD_FLIGHT_MS);
  // A disaster card lying face down turns over by itself after five seconds (prompt 127): `?card-reveal=<ms>` (`hold`,
  // moved on by `card-reveal:next`), else `VITE_CARD_REVEAL_MS`.
  const CARD_REVEAL = timing(typeof location === 'undefined' ? '' : location.search, 'card-reveal', import.meta.env.VITE_CARD_REVEAL_MS, REVEAL_MS);
  const CARD_TURN_HOLD = turnSetting(typeof location === 'undefined' ? '' : location.search);
  /** `open`: the cards are not kept face down once they land (the hands dealt as the game starts, prompt 120). */
  type Drawn = ReturnType<typeof cardsDrawn>[number] & { open?: boolean };
  interface Flight { id: number; seat: string; from: TablePoint; to: TablePoint; width: number; facing: number; delay: number; count: number; slot?: CardId; open?: boolean; reveals: boolean }
  interface Waiting { seat: string; at: TablePoint; width: number; facing: number; count: number; open: boolean; reveals: boolean }
  let pendingDraws = $state<Drawn[]>([]);
  let flights = $state<Flight[]>([]);
  let waitingCards = $state<Waiting[]>([]);
  let flightId = 0;
  /** Seats whose cards are not yet to be seen: drawn and waiting to fly, in the air, or lying face down. */
  const landing = $derived(new Set([...pendingDraws.map((d) => d.seat), ...flights.map((f) => f.seat), ...waitingCards.map((w) => w.seat)]));
  const centreOf = (el: Element | null): (TablePoint & { width: number; height: number }) | null => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width === 0 ? null : { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height };
  };
  function flyCards(drawn: Drawn[]) {
    if (CARD_FLIGHT.ms === 0 || drawn.length === 0) return;
    pendingDraws = [...pendingDraws, ...drawn];
  }
  // A turn in Europe (prompt 105): the cards dealt to the seat whose turn it is lie face down in its row, each in
  // the place it flew to, until tapped or until two seconds have passed; then the seat sails or waits.
  const CARD_FLIP = timing(typeof location === 'undefined' ? '' : location.search, 'card-flip', import.meta.env.VITE_CARD_FLIP_MS, FLIP_MS);
  interface Dealt { seat: string; id: CardId; landed: boolean }
  let dealt = $state<Dealt[]>([]);
  let pendingDeals = $state<Dealt[]>([]);
  function dealCards(seat: string, ids: CardId[]) {
    const flying = CARD_FLIGHT.ms > 0;
    const made = ids.map((id) => ({ seat, id, landed: !flying }));
    dealt = [...dealt, ...made];
    if (flying) pendingDeals = [...pendingDeals, ...made];
  }
  /** The cards lying face down in a seat's row: what they are is told nowhere on the table until they are turned. */
  const downAt = (seat: string): CardId[] => dealt.filter((d) => d.seat === seat).map((d) => d.id);
  function turnUp(id: CardId) {
    clearTimeout(flipTimers.get(id));
    flipTimers.delete(id);
    dealt = dealt.filter((d) => d.id !== id);
  }
  // Each card that has landed turns up by itself in its time; a scenario holding the turn (`?card-flip=hold`) moves it on with `card-flip:next`.
  const flipTimers = new Map<CardId, ReturnType<typeof setTimeout>>();
  $effect(() => {
    // The first turn's card waits out the roll for first player: its two seconds begin with the turn.
    if (starting) return;
    for (const d of dealt) {
      if (!d.landed || CARD_FLIP.hold || flipTimers.has(d.id)) continue;
      flipTimers.set(d.id, setTimeout(() => { flipTimers.delete(d.id); turnUp(d.id); }, CARD_FLIP.ms));
    }
  });
  // A card that left the hand, or a turn that moved on, is no longer waiting to be turned.
  $effect(() => {
    const turn = gameState.turn;
    const explorer = turn && explorerAt(gameState, turn.current);
    const keep = (d: Dealt) => Boolean(explorer && explorer.seat === d.seat && explorer.location.kind === 'europe' && explorer.hand.includes(d.id));
    if (untrack(() => dealt.some((d) => !keep(d)))) dealt = untrack(() => dealt).filter(keep);
    if (untrack(() => pendingDeals.some((d) => !keep(d)))) pendingDeals = untrack(() => pendingDeals).filter(keep);
  });
  $effect(() => {
    if (pendingDeals.length === 0 || starting || lingering || reveal || revealQueue.length) return;
    const deals = pendingDeals;
    void tick().then(() => {
      if (pendingDeals !== deals) return;
      const deck = centreOf(document.querySelector('[data-testid="deck"]'));
      const made: Flight[] = [];
      const down: CardId[] = [];
      deals.forEach((d, i) => {
        const seat = seats.find((s) => s.id === d.seat);
        const place = document.querySelector(`[data-testid="europe-card-${d.id}-${d.seat}"]`)?.parentElement ?? null;
        const to = centreOf(place);
        // No row to land in (the seat's panel stands aside): the card is simply there, face down, when the row returns.
        if (!deck || !seat || !to) return void down.push(d.id);
        // The card stands on its end in the row, as on the deck: it lands a quarter turn round from its player's facing.
        made.push({ id: ++flightId, seat: d.seat, from: deck, to, width: Math.max(to.width, to.height), facing: rotationFor(seat.edge) + 90, delay: i * STAGGER_MS, count: 1, slot: d.id, reveals: false });
      });
      pendingDeals = [];
      if (down.length) dealt = dealt.map((d) => (down.includes(d.id) ? { ...d, landed: true } : d));
      flights = [...flights, ...made];
    });
  });
  $effect(() => {
    if (pendingDraws.length === 0 || lingering || reveal || revealQueue.length) return;
    const drawn = pendingDraws;
    void tick().then(() => {
      if (pendingDraws !== drawn) return;
      const deck = centreOf(document.querySelector('[data-testid="deck"]'));
      const made: Flight[] = [];
      for (const d of drawn) {
        const seat = seats.find((s) => s.id === d.seat);
        // The player's turn record on the rail, or the rail itself before the seat has a line to its name.
        const to = centreOf(document.querySelector(`[data-testid="roll-log-${d.seat}"]`)) ?? centreOf(document.querySelector(`[data-testid="seat-rail-${d.seat}"]`));
        if (!deck || !seat || !to) continue;
        // The deck lies on its end: a card's length is the longer side of its box.
        const width = Math.max(deck.width, deck.height);
        const n = Math.min(d.count, MOST_FLIGHTS);
        for (let i = 0; i < n; i++) made.push({ id: ++flightId, seat: d.seat, from: deck, to, width, facing: rotationFor(seat.edge), delay: i * STAGGER_MS, count: d.count, open: d.open, reveals: d.kind === 'disaster' });
      }
      pendingDraws = [];
      flights = [...flights, ...made];
    });
  });
  /** The panel a face-down card turns into (prompt 102): the seat's card or hand standing unseen at its edge, or the hand under the roll for first player. */
  const panelToTurnInto = (seat: string) =>
    document.querySelector<HTMLElement>(`.landing[data-landing="true"] > [data-testid$="-edge-${seat}"]`) ?? document.querySelector<HTMLElement>(`[data-testid="first-player-edge-${seat}"] .landing[data-landing="true"] > *`);
  /** A card has landed: the last of its draw leaves one card lying face down on the turn record. */
  function landed(f: Flight) {
    flights = flights.filter((x) => x.id !== f.id);
    // A card dealt into the row in Europe lies in its own place there (prompt 105), not on the turn record.
    if (f.slot) return void (dealt = dealt.map((d) => (d.id === f.slot ? { ...d, landed: true } : d)));
    if (flights.some((x) => x.seat === f.seat)) return;
    const earlier = waitingCards.find((w) => w.seat === f.seat);
    waitingCards = [...waitingCards.filter((w) => w.seat !== f.seat), { seat: f.seat, at: f.to, width: f.width, facing: f.facing, count: f.count + (earlier?.count ?? 0), open: Boolean(f.open) && (earlier?.open ?? true), reveals: f.reveals || (earlier?.reveals ?? false) }];
  }
  // The hunt that closed the last turn (and the sick after it) is over once the next disaster card is drawn (prompt
  // 127): its columns in the box beside the hex go as the card leaves the deck, when the result at the edge has been read.
  let spentAtDraw = $state<string[]>([]);
  $effect(() => {
    if (spentAtDraw.length === 0 || lingering || reveal || revealQueue.length) return;
    const keys = spentAtDraw;
    spentAtDraw = [];
    answeredBoxes = untrack(() => answeredBoxes).filter((a) => !keys.includes(a.column.key));
  });
  let lastSeen: GameState | null = null;
  $effect(() => {
    const now = gameState;
    const before = lastSeen;
    lastSeen = now;
    if (!before || before === now) return;
    // A new game is a new table (prompt 116): nothing of the game before is left lying on it, neither a card dealt
    // or still in flight, nor the last result beside a hex, nor one read at an edge.
    if (before.gameId !== now.gameId || before.games !== now.games) {
      flights = [];
      waitingCards = [];
      dealt = [];
      answeredBoxes = [];
      lingering = null;
    }
    // A game loaded again (the page reloaded, prompt 101) is shown as it stands: nothing that happened before the
    // table looked is played out again, neither the cards drawn nor the directions rolled.
    if (before.gameId === now.gameId) {
      // The seat whose turn it is in Europe is dealt its cards into its row; any other draw flies to the turn record.
      const row = (CARD_FLIP.ms > 0 || CARD_FLIP.hold) && gameEvents.at(-1)?.type !== 'turn/undone' ? dealtInEurope(before, now) : null;
      // Only a new card is kept face down (prompt 120): the hands dealt as the game starts turn up as they land.
      flyCards(cardsDrawn(before, now).filter((d) => !(row && d.kind === 'donation' && d.seat === row.seat)).map((d) => (before.turn ? d : { ...d, open: true })));
      if (row) dealCards(row.seat, row.ids);
      playReveal(revealSteps(before, now));
      // The dice of an ask beside a hex are in: its column stays a while with them. With the table's own dice no
      // ask stood, and the terrain table is shown as it was decided.
      const answered = answeredColumn(before, now);
      // The policy chosen towards the natives is the answer to the box's first column (prompt 120).
      const last = gameEvents.at(-1);
      const approached = last?.type === 'natives/policy' ? approachColumn(before, Number((last.payload as { policy?: unknown }).policy)) : null;
      // So is what was done with the village found (prompt 125).
      const spoiled = last?.type === 'natives/spoils' ? spoilsColumn(before, SPOILS_CHOICES.indexOf((last.payload as { choice?: 'release' | 'keep' }).choice ?? 'release') + 1) : null;
      keepAnswered(answered ? [answered] : approached ? [approached] : spoiled ? [spoiled] : !before.awaiting ? tableDecided(before, now) : []);
      if (cardsDrawn(before, now).some((d) => d.kind === 'disaster')) spentAtDraw = untrack(() => answeredBoxes).map((a) => a.column.key);
    }
    if (AUTO_END_TURN) {
      const spent = endsItself(before, now, gameEvents.at(-1)?.type);
      if (spent) endingItself = spent;
      else if (endingItself && outOfMoves(now) !== endingItself) endingItself = null;
    }
    const lines = lingerLines(before, now);
    if (!lines) {
      // Another event came: an explored hex's result, kept until the next step, goes with it (prompt 65).
      if (lingering?.explored) lingering = null;
      return;
    }
    const seat = seats.find((s) => s.id === before.awaiting!.seat);
    if (seat) lingering = { seat, prompt: before.awaiting!.prompt, lines, explored: exploredBy(before.awaiting!.event.type, seat, lines, now) };
  });
  /**
   * A step into a hex whose dice are all in, the turn still the seat's with moves left (prompt 65): the result does not
   * go by itself but stays at the edge, reading "Explored a jungle hex; pick a new hex to explore, or end turn", the
   * board open to the next step and an End control in the panel; a step lost ends the turn and lingers like any throw.
   */
  function exploredBy(type: string, seat: Seat, lines: RollRecord[], now: GameState): { hex: HexId; terrain: string | null } | null {
    if (type !== 'expedition/moved' || lines.some((r) => r.lost)) return null;
    if (now.turn?.current !== seat.id || now.turn.phase !== 'act' || now.awaiting) return null;
    const explorer = explorerAt(now, seat.id);
    if (!explorer || moveTargets(now, explorer).length === 0) return null;
    const hex = (lines.find((r) => r.kind === 'terrain') ?? lines.at(-1))?.hex;
    return hex ? { hex, terrain: now.map[hex]?.terrain ?? null } : null;
  }
  $effect(() => {
    if (!lingering || lingering.explored || DICE_RESULT_MS === null) return;
    const t = setTimeout(() => (lingering = null), DICE_RESULT_MS);
    return () => clearTimeout(t);
  });
  /** The disaster card shown: not while a result lingers at the same seat (prompt 64). With one player at the table the
   *  next turn is the same seat's, and its card would cover the hunt's result the moment the die was in; the card waits
   *  the result's five seconds, or the tap on OK. Another seat's card stands at its own edge and waits for nothing. */
  const disasterShown = $derived(facingDisaster && lingering?.seat.id !== facingDisaster.seat.id ? facingDisaster : null);
  /** How long the decided roll is shown before play begins: `?first-player-pause=<ms>` (`hold` never begins by itself), else the build's, else three seconds. */
  const FIRST_PLAYER_PAUSE_MS: number | null = (() => {
    const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('first-player-pause');
    if (q === 'hold') return null;
    if (q !== null && q !== '' && Number.isFinite(Number(q))) return Number(q);
    const env = import.meta.env.VITE_FIRST_PLAYER_PAUSE_MS;
    return env !== undefined && env !== '' && Number.isFinite(Number(env)) ? Number(env) : 3000;
  })();
  $effect(() => {
    if (!starting || FIRST_PLAYER_PAUSE_MS === null) return;
    const g = game;
    const t = setTimeout(() => void g?.append('game/begun', {}), FIRST_PLAYER_PAUSE_MS);
    return () => clearTimeout(t);
  });
  const awaitingSeat = $derived(awaiting ? (seats.find((s) => s.id === awaiting.seat) ?? null) : null);
  // The dicecam never moves in the DOM (that would restart its camera); it parks in the south-west corner and, while
  // a roll is asked, comes to the middle of the board turned toward the seat that rolls, over the dimmed table.
  const dockW = $derived(target * 7);
  const dockH = $derived(target * 4.7);
  const dockPlace = $derived.by(() => {
    // The manual tray stays in its corner (prompt 67): it is tapped, not watched, and a box that jumps is one to chase.
    if (awaitingSeat && !manual) {
      const cx = (inset.left + viewport.w - inset.right) / 2;
      const cy = (inset.top + viewport.h - inset.bottom) / 2;
      return { x: cx - dockW / 2, y: cy - dockH / 2, rotation: rotationFor(awaitingSeat.edge), centred: true };
    }
    return { x: inset.left + target * 0.4, y: viewport.h - inset.bottom - target * 0.4 - dockH, rotation: 0, centred: false };
  });
  /** Where the manual tray stands, for the dice panels to open clear of it (prompt 67). */
  const trayRect = $derived(manual && physical ? { x: dockPlace.x, y: dockPlace.y, w: dockW, h: dockH } : null);
  /** The dice's corner whenever it is on the table, the camera's picture as well as the tray: the panel of a turn in Europe, a row of cards wide, stands clear of it (prompt 105). */
  const dockRect = $derived(physical && diceTray ? { x: dockPlace.x, y: dockPlace.y, w: dockW, h: dockH } : null);
  let dicecamStatus = $state<DicecamStatus>('starting');
  let dicecamSeen = $state<number | null>(null);
  /** The reading is the tray as it already lay, not a throw (prompts 20 and 21): the status line waits for a roll. */
  let dicecamStale = $state(false);
  let watch: Watch | null = null;
  /** The throw last taken, whichever seat threw it, and the tray as the engine last read it. */
  let lastThrow: Lie | null = null;
  let lastReading: Lie | null = null;
  /**
   * The engine saw the dice move since the last throw was taken (prompt 57). Every throw consumed is written to the
   * capture with it, so the offline check (`bun run diag:dice`) can tell a die taken again where it lay from a throw,
   * and the judge takes a die's changed face at an unmoved place as a throw only once it is true (prompt 58).
   */
  let motionSinceTake = false;
  $effect(() => {
    // Each ask watches afresh: what lies in the tray as it opens (the last throw taken, or dice left from before)
    // is not the throw, die by die (prompt 36), and the engine's first reading at the start of the run is the tray as found.
    // A throw gathered in parts (prompt 33) watches again for the rest after each part, the part just taken a lie.
    // Whether the engine has seen the dice move since the last throw was taken goes with it (prompt 58): until it
    // has, a die read with another face where a die lay is a flicker of the engine's reading, not a throw.
    watch = awaiting ? { ...gathering(awaiting.count, awaiting.have.length, lastThrow, lastReading), gathered: inParts(awaiting.count, awaiting.parts) } : null;
    if (watch && motionSinceTake) watch = moved(watch);
    dicecamSeen = null;
    dicecamStale = false;
    if (awaiting) diagLog('dice/asked', { seat: awaiting.seat, count: awaiting.count, have: awaiting.have, prompt: awaiting.prompt, rolled: awaiting.rolled, lying: lastReading?.dice ?? null });
  });
  function onDicecam(m: EngineMessage) {
    if (m.type === 'rolling') { dicecamSeen = 0; dicecamStale = false; motionSinceTake = true; if (watch) watch = moved(watch); recheck = null; dockHint = null; diagLog('dicecam/rolling', { asked: Boolean(awaiting) }); }
    else if (m.type === 'removed') { dicecamSeen = m.remaining; dicecamStale = false; }
    else if (m.type === 'error') diagLog('dicecam/error', m.message);
    else if (m.type === 'settled') {
      lastReading = lieOf(m);
      if (recheck) readAgain(m);
      if (!watch || !awaiting) { dicecamSeen = m.dice.length; return; }
      const ignore = watch.ignore;
      const judged = consider(watch, m);
      watch = judged.watch;
      dicecamSeen = judged.seen;
      dicecamStale = judged.stale;
      // A line per reading judged, for the console and the diagnostics capture: what lay where, and what the
      // table made of it; each die is judged on its own (prompt 36), so the line says how many rest where they lay.
      const lying = judged.resting ? `, ${judged.resting} lying` : '';
      const misread = judged.misread ? `, ${judged.misread} misread` : '';
      const verdict = (judged.accept ? `taken ${judged.accept.join(' ')}` : judged.stale ? 'lying there already' : judged.watch.pending ? 'read once' : `${judged.seen} of ${awaiting.count - awaiting.have.length} wanted`) + (judged.stale ? misread : lying + misread);
      console.debug('dicecam', m.rollId, lastReading.dice.map((d) => `${d.value}@${d.x.toFixed(2)},${d.y.toFixed(2)}`).join(' '), verdict);
      diagLog('dicecam/reading', { rollId: m.rollId, kind: m.kind, dice: m.dice.map((d) => ({ value: d.value, confidence: Number(d.confidence.toFixed(2)), askew: d.askew ?? false, at: d.normalizedPosition ?? null })), verdict });
      if (judged.accept) { lastThrow = lastReading; watch = null; recheck = null; dockHint = null; rolled(awaiting.seat, judged.accept, { rollId: m.rollId, dice: m.dice, lay: judged.lay ?? [], ignore }); }
    }
  }
  /**
   * A throw to the game, with where each die lay when the dicecam read it (prompt 37), so a tap on the picture finds
   * its die; and to the capture as `dice/consumed` (prompt 57): the faces and places, what else lay in the tray, what
   * the table ignored, whether anything moved since the last throw, and what the throw is for. Faces tapped (no
   * reading) are written the same way, without places.
   */
  async function rolled(seat: string, values: number[], read?: { rollId: string; dice: SeenDie[]; lay: (Point | null)[]; ignore: Lie[] }) {
    if (awaiting) diagLog('dice/consumed', consumedRecord(awaiting, seat, values, read ?? null, read ? 'dicecam' : 'tap', motionSinceTake));
    motionSinceTake = false;
    await game?.append('dice/rolled', read ? { seat, values, lay: read.lay } : { seat, values });
  }
  // A die in the picture tapped (prompt 37): the die of the game lying there is read again from the readings that
  // follow, and set right when two agree on another face; a second tap on it opens the six faces instead.
  let recheck: Recheck | null = null;
  let dockHint = $state<string | null>(null);
  function onDockTap(tap: DockTap) {
    const refused = new Set(gameState.diagnostics.map((d) => d.eventId));
    const found = tap.die?.normalizedPosition ? dieAt(gameEvents, tap.die.normalizedPosition, refused) : null;
    diagLog('dicecam/tapped', { at: tap.point, die: tap.die ? { value: tap.die.value, at: tap.die.normalizedPosition ?? null } : null, found });
    if (!tap.die) { dockHint = 'No die there'; return; }
    if (!found) { dockHint = 'Not a die of the game'; return; }
    const seat = seats.find((s) => s.id === found.seat) ?? seats[0];
    if (recheck && recheck.eventId === found.eventId && recheck.index === found.index) {
      // Tapped again: the player sets the face.
      recheck = null;
      dockHint = null;
      openDieMenu(seat, { label: 'die', value: found.value, from: { eventId: found.eventId, index: found.index } }, new DOMRect(tap.client.x, tap.client.y, 0, 0), dockPlace.rotation);
      return;
    }
    recheck = { ...found, at: tap.die.normalizedPosition!, seen: [] };
    dockHint = recheckText(found, { verdict: 'checking' });
  }
  function readAgain(reading: { rollId: string; dice: { value: number; confidence: number; askew?: boolean; normalizedPosition?: Point }[] }) {
    if (!recheck) return;
    const r = rechecked(recheck, reading);
    recheck = r.check;
    dockHint = recheckText(recheck, r.result);
    diagLog('dicecam/recheck', { die: { eventId: recheck.eventId, index: recheck.index, value: recheck.value }, seen: recheck.seen, verdict: r.result.verdict });
    if (r.result.verdict === 'gone') recheck = null;
    else if (r.result.verdict === 'changed') {
      const { seat, eventId, index } = recheck;
      recheck = { ...recheck, value: r.result.value };
      void game?.append('dice/corrected', { seat, eventId, index, value: r.result.value });
    }
  }
  /** The table rolls the rest of a gathered throw from the generator (prompt 33). */
  async function rolledAuto(seat: string) {
    if (awaiting) diagLog('dice/consumed', consumedRecord(awaiting, seat, [], null, 'auto', motionSinceTake));
    motionSinceTake = false;
    await game?.append('dice/rolled', { seat, auto: true });
  }
  async function toggleDice(on: boolean) {
    await game?.append('dice/physical', { on });
  }
  /** Who rolls, as the options show it (prompt 93): the table, real dice, or a tap on the tray the table draws. */
  const diceMode = $derived<DiceMode>(!physical ? 'table' : manual ? 'tap' : 'real');
  /** One choice sets both settings: the tray belongs to this device, the asking for every roll to the game. */
  async function setDiceMode(mode: DiceMode) {
    manual = mode === 'tap';
    writeManualDice(manual);
    if (physical !== (mode !== 'table')) await toggleDice(mode !== 'table');
  }
  /** The seed of the tray's dice, asked at its first throw: the game's code and how far the game has run. */
  const manualSeed = () => seedOf(gameState.gameId ?? '', gameEvents.length);
  /** Where the table knows dice to lie, for the manual tray to throw clear of (the judge reads a die there as resting). */
  const lyingDice = (): Point[] => [lastThrow, lastReading].flatMap((lie) => lie?.dice ?? []).filter((d) => d.x >= 0).map((d) => ({ x: d.x, y: d.y }));
  // A die set right after the fact (PROMPTS.md, prompt 37): a tap on a die in a log line (the rail's latest, the open
  // log, the prompt's lines so far) opens a radial menu of the six faces over the die, turned to the seat; the face
  // chosen goes as `dice/corrected`, which the reducer applies by folding the game again with the die changed, or
  // refuses with the reason when the game could not have gone on as it did. A refusal is shown at the seat's edge.
  let dieMenu = $state<{ seat: Seat; from: DieSource; value: number; x: number; y: number; rotation: number } | null>(null);
  /** Half the menu's width, with a little room: the menu is kept this far inside the viewport. */
  const menuReach = $derived(target * 1.7 + 4);
  function openDieMenu(seat: Seat, roll: Roll, anchor: DOMRect, rotation = rotationFor(seat.edge)) {
    if (!roll.from) return;
    const x = Math.min(viewport.w - menuReach, Math.max(menuReach, anchor.left + anchor.width / 2));
    const y = Math.min(viewport.h - menuReach, Math.max(menuReach, anchor.top + anchor.height / 2));
    dieMenu = { seat, from: roll.from, value: roll.value, x, y, rotation };
  }
  async function setDie(seat: string, from: DieSource, was: number, value: number) {
    dieMenu = null;
    if (value === was) return;
    await game?.append('dice/corrected', { seat, eventId: from.eventId, index: from.index, value });
  }
  /** A correction the reducer refused, shown at the seat's edge until the player carries on. */
  let dieNotice = $state<{ seat: Seat; value: number; why: string } | null>(null);
  /** How many refusals the state held when the game was opened: only a later one is a notice. */
  let noticedRefusals: number | null = null;
  $effect(() => {
    const diagnostics = gameState.diagnostics;
    if (noticedRefusals === null || diagnostics.length <= noticedRefusals) return;
    const fresh = diagnostics.slice(noticedRefusals);
    noticedRefusals = diagnostics.length;
    for (const d of fresh) {
      const e = gameEvents.find((x) => x.id === d.eventId);
      if (e?.type !== 'dice/corrected') continue;
      const { seat: id, value } = e.payload as { seat?: string; value?: number };
      const seat = seats.find((s) => s.id === id) ?? seats[0];
      dieNotice = { seat, value: value ?? 0, why: d.reason };
    }
  });
  function setDiagonal(inches: number) {
    diagonal = inches;
    writeDiagonalInches(inches);
    game?.publishGeometry(screenGeometry(diagonal, viewport.w, viewport.h));
  }
  async function endByAgreement() {
    const seat = gameState.turn?.current ?? gameState.seats.find((s) => s.uid)?.id;
    options = null;
    // Ended from the options, the table is cleared at once (prompt 115): no standings to tap past, the seats empty
    // and the board as printed, the screen a new table opens on. A game that ends by its rules still shows its standings.
    await game?.append('game/ended', { seat });
    await game?.append('game/continued', {});
  }
  // The rest of a seat's log, opened in the rail's log box from the "+" at the end of its latest line (prompt 35).
  let logOpenSeat = $state<string | null>(null);
  /** The seat's turns so far with its own lines (a joint expedition's lines fall on the mover's turn), the turn in progress last when it is the seat's. */
  function turnsOf(seat: string): LoggedTurn[] {
    const own = (t: LoggedTurn) => ({ ...t, log: t.log.filter((r) => r.seat === seat) });
    const past = gameState.history.map(own).filter((t) => t.log.length > 0);
    const turn = gameState.turn;
    if (!turn) return past;
    let now = own({ round: turn.round, seat: turn.current, log: turn.log });
    // A card lying face down in the row is not named in the turn's record either (prompt 105): its line waits with it.
    let hidden = turn.current === seat ? downAt(seat).length : 0;
    if (hidden) now = { ...now, log: now.log.map((r) => r).reverse().map((r) => (hidden > 0 && r.kind === 'action' && r.outcome.startsWith('drew ') ? (hidden--, { ...r, outcome: 'a card is dealt, face down' }) : r)).reverse() };
    return turn.current === seat || now.log.length > 0 ? [...past, now] : past;
  }
  let retiringSeat = $state<string | null>(null);
  const retiring = $derived.by(() => {
    if (!retiringSeat || gameState.turn?.current !== retiringSeat) return null;
    const seat = seats.find((s) => s.id === retiringSeat);
    const explorer = seat && explorerAt(gameState, seat.id);
    if (!seat || !explorer || explorer.location.kind === 'voyage' || explorer.location.kind === 'homeward') return null;
    const where = explorer.location.kind === 'europe' ? 'in Europe' : explorer.location.kind === 'captive' ? 'in captivity' : 'in Africa';
    return { seat, where };
  });
  async function retire(seat: string) {
    retiringSeat = null;
    await game?.append('explorer/retired', { seat });
  }
  async function perform(seat: string, specialty: string) {
    await game?.append('specialty/performed', { seat, specialty });
  }
  async function offerChief(seat: string, payload: Record<string, unknown>) {
    await game?.append('natives/offered', { seat, ...payload });
  }
  async function trade(seat: string, item: string, count: number, direction: 'buy' | 'sell') {
    await game?.append('natives/traded', { seat, item, count, direction });
  }
  /** The camp as it was set and confirmed (prompts 125 and 126), each change in the order the player set it. */
  async function campAsSet(seat: string, changes: { kind: string; item: string; count: number }[], cacheId: number | null) {
    for (const c of changes) {
      if (c.kind === 'pour') await takeWater(seat, -c.count);
      else if (c.kind === 'cache' && c.count < 0) { if (cacheId !== null) await game?.append('expedition/reorganised', { seat, action: 'take', item: c.item, count: -c.count, cacheId }); }
      else await game?.append('expedition/reorganised', { seat, action: c.kind === 'dismiss-sick' ? 'dismiss' : c.kind, item: c.item, count: c.count, ...(c.kind === 'dismiss-sick' ? { sick: true } : {}) });
    }
  }
  async function chooseSpoils(seat: string, choice: 'release' | 'keep') {
    await game?.append('natives/spoils', { seat, choice });
  }
  async function choosePolicy(seat: string, policy: number) {
    await game?.append('natives/policy', { seat, policy });
  }
  async function takeWater(seat: string, rations: number) {
    await game?.append('water/taken', { seat, rations });
  }
  async function move(hex: HexId, sure = false) {
    const seat = gameState.turn?.current;
    if (!seat) return;
    // Out of port with nothing bought: the player is asked first (prompt 120).
    const explorer = explorerAt(gameState, seat);
    const at = seats.find((x) => x.id === seat);
    if (!sure && at && explorer?.location.kind === 'port' && explorer.chart && nothingBought(explorer.chart)) return void (leavingPort = { seat: at, hex, port: BOARD.ports[explorer.location.port].name });
    leavingPort = null;
    outfitAgain = null;
    await game?.append('expedition/moved', { seat, path: [hex] });
  }

  // The cards a seat has not looked at yet (prompt 44): the hand dealt at the start, shown beside the roll for first
  // player while the table stands still, and after that, or a card drawn later, at the seat's edge until taken or the
  // seat acts. The panel stands aside while another panel of the seat's is up.
  const unseenAt = (seat: string): CardId[] => explorerAt(gameState, seat)?.unseen ?? [];
  const busySeats = $derived(new Set([awaitingSeat?.id, outfitting?.seat.id, facingDisaster?.seat.id, facingNatives?.seat.id, dealingSpoils?.seat.id, negotiating?.seat.id, trading?.seat.id, retiring?.seat.id, splitting?.seat.id, reorganising?.seat.id, dieNotice?.seat.id, lingering?.seat.id, leavingPort?.seat.id].filter((x): x is SeatId => Boolean(x))));
  // The prompt to move (prompt 74): the turn's record at the seat's edge says what the table waits for, a hex picked
  // or the end of the turn, whenever no other panel of the seat's is saying something else.
  const movePrompt = $derived.by(() => {
    const p = starting ? null : movePromptFor(gameState);
    const seat = p && seats.find((s) => s.id === p.seat);
    if (!p || !seat || busySeats.has(seat.id) || unseenAt(seat.id).length > 0) return null;
    if (reveal || revealQueue.length || endingItself || sailingSeat === seat.id || publishingSeat === seat.id) return null;
    return { seat, left: p.left, natives: p.natives === true };
  });
  // In port with nowhere to step (prompt 109): the same place asks "In port:" with the ship home and the hourglass.
  const portPrompt = $derived.by(() => {
    const t = gameState.turn;
    if (starting || movePrompt || !t || gameState.ended || gameState.awaiting || t.phase !== 'act') return null;
    const seat = seats.find((s) => s.id === t.current);
    const explorer = seat && explorerAt(gameState, seat.id);
    if (!seat || !explorer || busySeats.has(seat.id) || unseenAt(seat.id).length > 0) return null;
    if (reveal || revealQueue.length || publishingSeat === seat.id) return null;
    const port = explorer.chart || partyOf(gameState, explorer) ? portOf(explorer) : null;
    if (!port || moveTargets(gameState, explorer).length > 0) return null;
    return { seat, name: BOARD.ports[port].name };
  });
  // The hexes open to a step, as they lie on the page: the prompt to move, and an explored hex's result, stand clear of them.
  let targetsRect = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  $effect(() => {
    void boardTargets;
    void viewport.w;
    void viewport.h;
    void tick().then(() => {
      const boxes = [...document.querySelectorAll('[data-testid^="move-target-"]')].map((n) => n.getBoundingClientRect());
      if (boxes.length === 0) return void (targetsRect = null);
      const x = Math.min(...boxes.map((b) => b.left));
      const y = Math.min(...boxes.map((b) => b.top));
      targetsRect = { x, y, w: Math.max(...boxes.map((b) => b.right)) - x, h: Math.max(...boxes.map((b) => b.bottom)) - y };
    });
  });
  // The seat whose turn it is in Europe (prompt 105): its whole hand in a row at its edge, with what the turn asks
  // of it, while no other panel of the seat's is up and it is not picking hexes to publish.
  const europeTurn = $derived.by(() => {
    const turn = gameState.turn;
    if (!turn || starting || gameState.ended || (turn.phase !== 'act' && turn.phase !== 'discard')) return null;
    const seat = seats.find((s) => s.id === turn.current);
    const explorer = seat && explorerAt(gameState, seat.id);
    if (!seat || !explorer || explorer.location.kind !== 'europe') return null;
    // Picking hexes to publish on the map, the panel stands aside; with none left to pick it is back.
    if (busySeats.has(seat.id) || (publishingSeat === seat.id && publishTargets.length > 0)) return null;
    const cash = sailingCash(seat.id);
    const sail = destinations(explorer.hand, cash, PASSAGE_FARE);
    return { seat, explorer, cash, over: turn.phase === 'discard' ? explorer.hand.length - HAND_LIMIT : 0, sail: sail.free.length || sail.elsewhere.affordable ? sail : null };
  });
  const donationPanels = $derived(starting ? [] : seats.filter((seat) => unseenAt(seat.id).length > 0 && !busySeats.has(seat.id) && !(gameState.turn?.current === seat.id && explorerAt(gameState, seat.id)?.location.kind === 'europe')));
  async function takeCards(seat: string) {
    await game?.append('cards/seen', { seat });
  }

  onMount(() => {
    diagonal = readDiagonalInches();
    manual = readManualDice();
    viewport = { w: innerWidth, h: innerHeight };
    // The table follows its window: the board, rails and panels are derived from the viewport.
    const onResize = () => {
      viewport = { w: innerWidth, h: innerHeight };
      opened?.publishGeometry(screenGeometry(diagonal, viewport.w, viewport.h));
    };
    addEventListener('resize', onResize);
    // A scenario holding the terrain's reveal (`?terrain-reveal=hold`) steps it on with this event.
    const onRevealNext = () => nextReveal();
    // A scenario holding the box's answered columns (`?roll-box=hold`) lets their four seconds pass with this event.
    const onBoxNext = () => (answeredBoxes = []);
    addEventListener('roll-box:next', onBoxNext);
    addEventListener('terrain-reveal:next', onRevealNext);
    // A scenario holding the cards dealt face down in Europe (`?card-flip=hold`) lets their two seconds pass with this event.
    const onFlipNext = () => { for (const d of dealt.filter((x) => x.landed)) turnUp(d.id); };
    addEventListener('card-flip:next', onFlipNext);
    // A scenario holding the telling of a sailing (`?sail-notice=hold`) lets its two seconds pass with this event.
    const onSailNext = () => (sailed = null);
    addEventListener('sail-notice:next', onSailNext);
    const detachTooltips = attachTooltips(document.body);
    let opened: Game | null = null;
    openGame({
      layout,
      onChange: (g) => {
        gameEvents = g.events;
        gameState = g.state;
        status = g.status;
      },
      onIntent: async (intent, g) => {
        if (intent.action === 'seat/take') await g.append('seat/taken', { seat: intent.seat, uid: intent.uid, name: intent.name });
        if (intent.action === 'seat/leave') await g.append('seat/left', { uid: intent.uid });
      }
    }).then(async (g) => {
      opened = g;
      game = g;
      noticedRefusals = g.state.diagnostics.length;
      g.publishGeometry(screenGeometry(diagonal, viewport.w, viewport.h));
      if (g.relayUrl) {
        const entries = await Promise.all(
          seats.map(async (seat) => {
            const url = `${location.origin}${base}/hand/?session=${g.gameId}&seat=${seat.id}`;
            const image = await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 1, width: 240, color: { dark: '#1c2a2e', light: '#fffaf0' } });
            return [seat.id, { url, image }] as const;
          })
        );
        qr = Object.fromEntries(entries);
      }
    });
    return () => {
      removeEventListener('resize', onResize);
      removeEventListener('terrain-reveal:next', onRevealNext);
      removeEventListener('roll-box:next', onBoxNext);
      removeEventListener('card-flip:next', onFlipNext);
      removeEventListener('sail-notice:next', onSailNext);
      detachTooltips();
      opened?.close();
    };
  });
</script>

<main
  data-e2e-layout
  data-testid="table"
  data-e2e-no-scroll
  style="--target:{target}px; --scale:{scale}; --qr:{qrSize}px; --rail-length:{Math.min(viewport.w, viewport.h) * 0.5}px; --rail-depth:{railDepth}px; --gap:{target * 0.3}px; --inset-top:{inset.top}px; --inset-right:{inset.right}px; --inset-bottom:{inset.bottom}px; --inset-left:{inset.left}px"
  data-diagonal={diagonal}
  data-mm-per-px={k}
>
  <div class="board" data-testid="board" data-e2e-fit style="inset: {inset.top}px {inset.right}px {inset.bottom}px {inset.left}px">
    <HexBoard width={boardW} height={boardH} touch={target} tokens={boardTokens} {portChoices} onport={bookPassage} mapped={gameState.map} caches={Object.values(gameState.caches)} targets={boardTargets} onhex={move} publishable={publishTargets} onpublish={publish} {reveal} {around} flowing={riverKnownSoFar(gameState)} drained={drainageCounts(gameState.map)} veiled={veiledHex} provisional={provisionalTerrain(awaiting)} />
  </div>

  {#if canStart}
    <button class="start" data-testid="start-game" aria-label="Start the game{roundLimit ? ` of ${roundLimit} rounds` : ''}" onclick={start}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
    </button>
    <!-- The length of the game (prompt 63): a button that reads it; its tap opens the chooser beneath, with no limit among the choices. -->
    <button class="limit" data-testid="round-limit" data-rounds={roundLimit ?? ''} aria-expanded={limitOpen} aria-label={roundLimit ? `The game is ${roundLimit} rounds long: tap to change it` : 'No round limit, the game ends by consensus: tap to change it'} onclick={() => (limitOpen = !limitOpen)} data-e2e-fit>{roundLimit ? `${roundLimit} rounds` : 'no limit'}</button>
    {#if limitOpen}
      <span class="limit-chooser" data-testid="round-limit-popup" role="group" aria-label="The length of the game" data-e2e-fit>
        <button data-testid="round-limit-less5" aria-label="Five rounds fewer" onclick={() => limitBy(-5)}>−5</button>
        <button data-testid="round-limit-less" aria-label="One round fewer" onclick={() => limitBy(-1)}>−</button>
        <span class="rounds" data-testid="round-limit-count" aria-label={roundLimit ? `${roundLimit} rounds` : 'No round limit: the game ends by consensus'}>{roundLimit ?? '∞'}</span>
        <button data-testid="round-limit-more" aria-label="One round more" onclick={() => limitBy(1)}>+</button>
        <button data-testid="round-limit-more5" aria-label="Five rounds more" onclick={() => limitBy(5)}>+5</button>
        <button class="none" data-testid="round-limit-none" aria-pressed={roundLimit === null} aria-label="No limit: the game ends by consensus" onclick={() => (roundLimit = null)}>∞</button>
        <button class="done" data-testid="round-limit-done" aria-label="Done" onclick={() => (limitOpen = false)}>✓</button>
      </span>
    {/if}
  {/if}

  {#if gameState.ended}
    <GameOver ended={gameState.ended} game={gameState.games + 1} {viewport} oncontinue={() => game?.append('game/continued', {})} />
  {/if}

  {#if awaiting && awaitingSeat}
    <!-- The table stands still until the dice are rolled: nothing else can be tapped, which is also what the reducer says. -->
    <!-- While the ways out of a hex are numbered on the board (prompt 96) the board is not dimmed, and the ask stands clear of them. -->
    <div class="scrim" class:clear={Boolean(reveal) || Boolean(around) || Boolean(rollBox)} data-testid="dice-scrim" aria-hidden="true"></div>
    <!-- The ask stays to be read while a direction is played out on the board (prompt 108); it stands clear of it. -->
    <EdgePanel seat={awaitingSeat} {viewport} inset={railDepth + target * 0.4} testid="dice-edge-{awaitingSeat.id}" raised clear={[trayRect, aroundRect, tableRect]}>
      <DicePrompt seat={awaitingSeat.id} prompt={awaiting.prompt} count={awaiting.count} rolled={awaiting.event.type === 'game/started' ? [] : awaiting.rolled} sofar={awaiting.sofar} asked={awaiting.event.type === 'game/started' ? [] : awaiting.asked} have={awaiting.have} status={manual ? 'active' : dicecamStatus} seen={dicecamSeen} stale={dicecamStale} configured={diceTray} {manual} parts={awaiting.parts} note={emptyNote} onroll={(values) => rolled(awaitingSeat!.id, values)} onauto={() => rolledAuto(awaitingSeat!.id)} oncorrect={(roll, anchor) => openDieMenu(awaitingSeat!, roll, anchor)} />
    </EdgePanel>
  {:else if lingering}
    <!-- The last die is in: what it decided stays at the seat's edge for a moment (prompts 54 and 55), the table still until it is read.
         A hex explored with moves left keeps its result until the next step or the End in the panel, the board open (prompt 65). -->
    {#if !lingering.explored}
      <div class="scrim" class:clear={Boolean(reveal) || Boolean(rollBox)} data-testid="dice-result-scrim" aria-hidden="true"></div>
    {/if}
    <EdgePanel seat={lingering.seat} {viewport} inset={railDepth + target * 0.4} testid="dice-result-edge-{lingering.seat.id}" raised clear={lingering.explored ? [trayRect, targetsRect, aroundRect, tableRect] : [trayRect, aroundRect, tableRect]}>
      <DiceResult seat={lingering.seat.id} prompt={lingering.prompt} lines={lingering.lines} explored={lingering.explored} left={movePromptFor(gameState)?.left ?? null} ondone={() => (lingering = null)} onend={() => { const seat = lingering!.seat; lingering = null; void endTurn(seat); }} oncorrect={(roll, anchor) => openDieMenu(lingering!.seat, roll, anchor)} />
    </EdgePanel>
  {:else if movePrompt}
    <!-- Nothing asked, nothing just decided: the turn's record prompts for the next step or the end of the turn (prompt 74). -->
    <EdgePanel seat={movePrompt.seat} {viewport} inset={railDepth + target * 0.4} testid="move-prompt-edge-{movePrompt.seat.id}" clear={[trayRect, targetsRect]}>
      <MovePrompt seat={movePrompt.seat.id} left={movePrompt.left} natives={movePrompt.natives} onend={() => endTurn(movePrompt!.seat)} />
    </EdgePanel>
  {:else if portPrompt}
    <EdgePanel seat={portPrompt.seat} {viewport} inset={railDepth + target * 0.4} testid="port-prompt-edge-{portPrompt.seat.id}" clear={trayRect}>
      <PortPrompt seat={portPrompt.seat.id} port={portPrompt.name} onsail={() => sailHome(portPrompt!.seat)} onremain={() => endTurn(portPrompt!.seat)} />
    </EdgePanel>
  {/if}
  {#if starting}
    <!-- The first player is decided: the table stands still while every station reads its roll and the winner's glows. -->
    <div class="scrim" data-testid="first-player-scrim" aria-hidden="true"></div>
  {/if}
  {#each firstPlayerRolls as r (r.seat.id)}
    <EdgePanel seat={r.seat} {viewport} inset={railDepth + target * 0.4} testid="first-player-edge-{r.seat.id}" raised clear={trayRect}>
      <FirstPlayerRoll seat={r.seat.id} values={r.values} winner={r.winner} decided={r.decided} />
      {#if r.decided && unseenAt(r.seat.id).length}
        <!-- The hand dealt, in full under the roll (prompt 44), while the table stands still; the first turn's card is not among them, it waits face down (prompt 105). -->
        <div class="landing" data-landing={landing.has(r.seat.id)}>
          <DonationCards seat={r.seat.id} ids={unseenAt(r.seat.id).filter((id) => !downAt(r.seat.id).includes(id))} ontake={() => takeCards(r.seat.id)} />
        </div>
      {/if}
    </EdgePanel>
  {/each}
  {#if europeTurn}
    {@const e = europeTurn}
    <EdgePanel seat={e.seat} {viewport} inset={railDepth + target * 0.4} testid="europe-turn-edge-{e.seat.id}" clear={dockRect}>
      <EuropeTurn
        seat={e.seat.id}
        hand={e.explorer.hand}
        total={e.cash - handValue(downAt(e.seat.id))}
        faceDown={downAt(e.seat.id)}
        inFlight={dealt.filter((d) => d.seat === e.seat.id && !d.landed).map((d) => d.id)}
        over={e.over}
        sail={e.sail}
        sailing={sailingSeat === e.seat.id}
        {elsewhere}
        ondiscard={(id) => discard(e.seat, id)}
        onturn={turnUp}
        onwait={() => endTurn(e.seat)}
        onsail={() => toggleSailing(e.seat.id)}
        onstay={() => toggleSailing(e.seat.id)}
        ondestination={(d: Destination) => bookPassage(d.port)}
        onelsewhere={() => (elsewhere = !elsewhere)}
      />
    </EdgePanel>
  {/if}
  {#if sailed}
    {#key sailed.n}
      <EdgePanel seat={sailed.seat} {viewport} inset={railDepth + target * 0.4} testid="sail-notice-edge-{sailed.seat.id}" clear={dockRect}>
        <p class="sail-notice" class:held={SAIL_NOTICE.hold} data-testid="sail-notice-{sailed.seat.id}" role="status" style="--ms:{SAIL_NOTICE.ms}ms">{sailed.text}</p>
      </EdgePanel>
    {/key}
  {/if}
  {#each donationPanels as seat (seat.id)}
    <div class="landing" data-landing={landing.has(seat.id)}>
      <EdgePanel {seat} {viewport} inset={railDepth + target * 0.4} testid="donations-edge-{seat.id}">
        <DonationCards seat={seat.id} ids={unseenAt(seat.id)} ontake={() => takeCards(seat.id)} />
      </EdgePanel>
    </div>
  {/each}
  {#if physical && diceTray}
    <div class="dock-area" data-testid="dicecam-place" data-centred={dockPlace.centred} data-raised={dockPlace.centred || (manual && Boolean(awaiting))} data-faded={Boolean(reveal) && dockPlace.centred} style="left:{dockPlace.x}px; top:{dockPlace.y}px; width:{dockW}px; height:{dockH}px; rotate:{dockPlace.rotation}deg">
      {#if manual}
        <!-- The tray speaks for the engine (prompt 66): its throws come through the same judge as a camera's readings. -->
        <ManualDice wanted={awaiting ? awaiting.count - awaiting.have.length : 0} ask={awaiting ? `${awaiting.event.id}:${awaiting.rolled.length}:${awaiting.have.length}` : ''} seed={manualSeed} lying={lyingDice} onmessage={onDicecam} />
      {:else}
      <Dicecam url={DICECAM_URL} onmessage={onDicecam} onstatus={(s) => { dicecamStatus = s; diagLog('dicecam/status', s); }} ontap={onDockTap} hint={dockHint} rotation={dockPlace.rotation} />
      {/if}
    </div>
  {/if}

  {#if dieMenu}
    <!-- The six faces round the die tapped (prompt 37), turned to the seat; a tap anywhere else leaves the die as it is. -->
    <div class="menu-scrim" data-testid="die-menu-scrim" role="presentation" onclick={() => (dieMenu = null)}></div>
    <div class="menu-layer" data-testid="die-menu-place-{dieMenu.seat.id}" data-e2e-fit style="left:{dieMenu.x}px; top:{dieMenu.y}px; rotate:{dieMenu.rotation}deg">
      <RadialMenu seat={dieMenu.seat.id} current={dieMenu.value} onselect={(v) => setDie(dieMenu!.seat.id, dieMenu!.from, dieMenu!.value, v)} oncancel={() => (dieMenu = null)} />
    </div>
  {/if}
  {#if dieNotice}
    <!-- The reducer would not change the die: why, at the seat's edge, and the game goes on as it is. -->
    <div class="scrim" data-testid="die-notice-scrim" aria-hidden="true"></div>
    <EdgePanel seat={dieNotice.seat} {viewport} inset={railDepth + target * 0.4} testid="die-notice-{dieNotice.seat.id}" raised>
      <div class="notice" role="alertdialog" aria-labelledby="die-notice-title-{dieNotice.seat.id}">
        <p class="title" id="die-notice-title-{dieNotice.seat.id}">The die cannot be changed to a {dieNotice.value}</p>
        <p class="why" data-testid="die-notice-why-{dieNotice.seat.id}">{dieNotice.why.replace(/^./, (c) => c.toUpperCase())}.</p>
        <button type="button" class="carry-on" data-testid="die-notice-ok-{dieNotice.seat.id}" onclick={() => (dieNotice = null)}>Carry on</button>
      </div>
    </EdgePanel>
  {/if}

  {#if rollBox && rollBoxSeat}
    <RollBox hex={rollBox.hex} seat={rollBox.seat} columns={rollBox.columns} rotation={rotationFor(rollBoxSeat.edge)} {viewport} seatAt={rollBoxSeat.edge === 'bottom' ? positionAlongEdge(rollBoxSeat) : rollBoxSeat.edge === 'top' ? 1 - positionAlongEdge(rollBoxSeat) : rollBoxSeat.edge === 'left' ? 0 : 1} onplace={(rect) => (tableRect = rect)} slide={ROLL_SLIDE}
      onchoose={(choice, face) => (choice === 'approach' ? choosePolicy(rollBox!.seat, face) : chooseSpoils(rollBox!.seat, SPOILS_CHOICES[face - 1]))} />
  {/if}

  {#if outfitting}
    <EdgePanel seat={outfitting.seat} {viewport} inset={railDepth + target * 0.4} testid="outfit-panel-{outfitting.seat.id}">
      <ExpeditionChart seat={outfitting.seat.id} port={outfitting.port} budget={outfitting.budget} bought={outfitting.bought} onconfirm={(p) => outfit(outfitting!.seat, p)} />
    </EdgePanel>
  {/if}
  {#if leavingPort}
    <!-- Out of port with nothing bought (prompt 120): asked first, the table still until it is answered. -->
    <div class="scrim" data-testid="leave-port-scrim" aria-hidden="true"></div>
    <EdgePanel seat={leavingPort.seat} {viewport} inset={railDepth + target * 0.4} testid="leave-port-edge-{leavingPort.seat.id}" raised>
      <div class="notice" data-testid="leave-port-{leavingPort.seat.id}" role="alertdialog" aria-labelledby="leave-port-title-{leavingPort.seat.id}">
        <p class="title" id="leave-port-title-{leavingPort.seat.id}">Leave {leavingPort.port} with nothing?</p>
        <p class="why" data-testid="leave-port-why-{leavingPort.seat.id}">The expedition has not been outfitted: no men, no food, no gifts. Once out of port nothing more can be bought.</p>
        <span class="choices">
          <button type="button" class="carry-on back" data-testid="leave-port-cancel-{leavingPort.seat.id}" onclick={() => { const seat = leavingPort!.seat.id; leavingPort = null; outfitAgain = seat; }}>Cancel</button>
          <button type="button" class="carry-on" data-testid="leave-port-proceed-{leavingPort.seat.id}" onclick={() => move(leavingPort!.hex, true)}>Proceed</button>
        </span>
      </div>
    </EdgePanel>
  {/if}

  {#if disasterShown}
    <div class="scrim" data-testid="disaster-scrim" aria-hidden="true"></div>
    <div class="landing" data-landing={landing.has(disasterShown.seat.id)}>
      <EdgePanel seat={disasterShown.seat} {viewport} inset={railDepth + target * 0.4} testid="disaster-edge-{disasterShown.seat.id}" raised>
        <DisasterCard seat={disasterShown.seat.id} card={disasterShown.card} applies={disasterShown.applies} onface={() => game?.append('disaster/faced', { seat: disasterShown!.seat.id })} />
      </EdgePanel>
    </div>
  {/if}
  {#if facingNatives}
    <EdgePanel seat={facingNatives.seat} {viewport} inset={railDepth + target * 0.4} testid="policy-edge-{facingNatives.seat.id}" clear={tableRect}>
      <PolicyChooser seat={facingNatives.seat.id} tribe={facingNatives.tribe.id} warriors={facingNatives.tribe.warriors} attitude={facingNatives.tribe.attitude} regard={facingNatives.tribe.regard[facingNatives.seat.id] ?? 0} onchoose={(policy) => choosePolicy(facingNatives!.seat.id, policy)} />
    </EdgePanel>
  {/if}

  {#if dealingSpoils}
    <EdgePanel seat={dealingSpoils.seat} {viewport} inset={railDepth + target * 0.4} testid="spoils-edge-{dealingSpoils.seat.id}" clear={tableRect}>
      <SpoilsChooser seat={dealingSpoils.seat.id} prisoners={dealingSpoils.prisoners} onchoose={(choice) => chooseSpoils(dealingSpoils!.seat.id, choice)} />
    </EdgePanel>
  {/if}

  {#if negotiating}
    <EdgePanel seat={negotiating.seat} {viewport} inset={railDepth + target * 0.4} testid="negotiation-edge-{negotiating.seat.id}">
      <NegotiationPanel seat={negotiating.seat.id} tribe={negotiating.tribe.id} warriors={negotiating.tribe.warriors} gifts={negotiating.explorer.chart!.gifts}
        onoffer={(gifts) => offerChief(negotiating!.seat.id, { gifts })} oneverything={() => offerChief(negotiating!.seat.id, { everything: true })} ondecline={() => offerChief(negotiating!.seat.id, { decline: true })} />
    </EdgePanel>
  {/if}
  {#if trading}
    <EdgePanel seat={trading.seat} {viewport} inset={railDepth + target * 0.4} testid="trade-edge-{trading.seat.id}">
      <TradePanel seat={trading.seat.id} prices={trading.prices} bought={trading.bought} sold={trading.sold} chart={trading.explorer.chart!} works={trading.explorer.specialties.filter((sp) => sp === 'evangelism' || sp === 'medicine')} owed={worksOwed(gameState, trading.explorer)} onwork={(sp) => perform(trading!.seat.id, sp)} ontrade={(item, count, direction) => trade(trading!.seat.id, item, count, direction)} ondone={() => game?.append('natives/done', { seat: trading!.seat.id })} />
    </EdgePanel>
  {/if}

  {#if retiring}
    <EdgePanel seat={retiring.seat} {viewport} inset={railDepth + target * 0.4} testid="retire-edge-{retiring.seat.id}">
      <RetirePanel seat={retiring.seat.id} where={retiring.where} onconfirm={() => retire(retiring!.seat.id)} oncancel={() => (retiringSeat = null)} />
    </EdgePanel>
  {/if}

  {#if splitting}
    <EdgePanel seat={splitting.seat} {viewport} inset={railDepth + target * 0.4} testid="split-edge-{splitting.seat.id}">
      <SplitPanel seat={splitting.seat.id} chart={splitting.chart} onsplit={(take) => { const seat = splitting!.seat.id; splittingSeat = null; game?.append('expedition/split', { seat, take }); }} onclose={() => (splittingSeat = null)} />
    </EdgePanel>
  {/if}

  {#if reorganising}
    <EdgePanel seat={reorganising.seat} {viewport} inset={railDepth + target * 0.4} testid="reorganise-edge-{reorganising.seat.id}">
      <ReorganisePanel seat={reorganising.seat.id} chart={reorganising.explorer.chart!} sick={reorganising.sick} caches={reorganising.caches} round={gameState.turn!.round} waterHere={reorganising.waterHere} waterShed={reorganising.waterShed} waterStep={WATER_STEP}
        onconfirm={(changes, cacheId) => campAsSet(reorganising!.seat.id, changes, cacheId)}
        onrecover={(cacheId) => game?.append('cache/recovered', { seat: reorganising!.seat.id, cacheId })}
        onclose={() => (reorganisingSeat = null)} />
    </EdgePanel>
  {/if}

  {#if gameState.deck}
    <div class="deck-area" data-e2e-fit>
      <DeckStack count={gameState.deck.draw.length} />
    </div>
  {/if}
  {#each flights as f (f.id)}
    <CardFlight seat={f.seat} from={f.from} to={f.to} width={f.width} facing={f.facing} ms={CARD_FLIGHT.ms} delay={f.delay} hold={CARD_FLIGHT.hold} onland={() => landed(f)} />
  {/each}
  {#each waitingCards as w (w.seat)}
    <CardWaiting seat={w.seat} at={w.at} width={w.width} facing={w.facing} count={w.count} auto={w.open} reveal={w.reveals ? CARD_REVEAL : null} hold={CARD_TURN_HOLD} target={() => panelToTurnInto(w.seat)} onturned={() => (waitingCards = waitingCards.filter((x) => x.seat !== w.seat))} />
  {/each}

  <!-- A seat's span: its share of the edge, less the gap at each end along the long edges and less a rail's depth at each end along the short ones, so the corners belong to the long edges' rails; an even number of pixels keeps the centred content on whole pixels. -->
  {#each shownSeats as seat (seat.id)}
    <SeatRail {seat} state={seatState(seat)} qrImage={qr[seat.id]?.image} qrUrl={qr[seat.id]?.url} onjoin={join} onleave={gameState.turn || gameState.ended ? null : leave} current={gameState.turn?.current === seat.id} span={seat.edge === 'bottom' || seat.edge === 'top' ? viewport.w / seat.count - 2 * target : 2 * Math.floor((viewport.h / seat.count - 2 * railDepth) / 2)}>
      {#snippet content()}
        {@const explorer = explorerAt(gameState, seat.id)}
        {#if explorer}
          {@const canRetire = gameState.turn?.current === seat.id && explorer.location.kind !== 'voyage' && explorer.location.kind !== 'homeward'}
          <svelte:element this={canRetire ? 'button' : 'span'} class="turn-marker" role={canRetire ? 'button' : undefined} data-testid="turn-marker-{seat.id}" data-current={gameState.turn?.current === seat.id} aria-label={canRetire ? 'It is this seat\'s turn; tap the explorer to retire him' : gameState.turn?.current === seat.id ? 'It is this seat\'s turn' : ''} onclick={canRetire ? () => (retiringSeat = retiringSeat === seat.id ? null : seat.id) : undefined}>
            <ExplorerToken {explorer} />
          </svelte:element>
          {#if gameState.turn}
            {@const mine = gameState.turn.current === seat.id}
            {@const discarding = mine && gameState.turn.phase === 'discard'}
            <!-- A hand swollen by publication (a card per hex) overlaps its cards so the rail still fits; the limit applies next turn. -->
            <span class="hand" class:crowded={explorer.hand.length > 7} style="--overlap:{explorer.hand.length > 7 ? Math.min(0.85, 0.4 + (explorer.hand.length - 7) * 0.06) : 0}" data-testid="hand-{seat.id}" data-count={explorer.hand.length}>
              {#each explorer.hand as id (id)}
                {#if downAt(seat.id).includes(id)}
                  <span class="card-down" data-testid="card-{id}-{seat.id}" data-face="down" aria-label="A card dealt, face down"></span>
                {:else}
                  <Card {id} seat={seat.id} onselect={discarding ? (c) => discard(seat, c) : undefined} />
                {/if}
              {/each}
            </span>
            {@const party = partyOf(gameState, explorer)}
            {#if explorer.chart}
              <ChartSummary seat={seat.id} chart={explorer.chart} sick={explorer.sick} specimens={explorer.specimens} />
            {:else if party}
              <!-- A companion's rail: the men icon and the leader's colour; the leader's own rail counts the explorers. -->
              <span class="party" data-testid="party-{seat.id}" data-party={party.id} data-leader={party.leader} data-mover={moverOf(gameState, party)} aria-label="In a joint expedition led by {party.leader}; it moves on {moverOf(gameState, party)}'s turn">
                <Icon name="people" size="1.2em" />
                {#if party.leader === seat.id}{party.members.length}{:else}<span class="leader" style="--colour:{colourFor(holderOf(gameState, explorer).seat)}"></span>{/if}
              </span>
            {:else}
              <span class="money" data-testid="money-{seat.id}" aria-label={explorer.location.kind === 'europe' ? 'Money raised' : 'Expedition budget'}>${explorer.location.kind === 'europe' ? handValue(explorer.hand.filter((id) => !downAt(seat.id).includes(id))) : explorer.money}</span>
            {/if}
            {#if party && explorer.chart}
              <span class="party" data-testid="party-{seat.id}" data-party={party.id} data-leader={party.leader} data-mover={moverOf(gameState, party)} aria-label="Leading a joint expedition with {party.members.filter((s) => s !== seat.id).join(', ')}; it moves on {moverOf(gameState, party)}'s turn">
                <Icon name="people" size="1.2em" />{party.members.length}
              </span>
            {/if}
            <Tally seat={seat.id} points={scoreOf(gameState, seat.id as SeatId)} />
            {#if mine}
              {#if explorer.location.kind === 'europe' && gameState.turn.phase === 'act' && publishable(gameState, seat.id as SeatId).length}
                <button class="reorganise" data-testid="publish-{seat.id}" aria-label="Publish discoveries: choose the hexes on the map" aria-pressed={publishingSeat === seat.id} onclick={() => (publishingSeat = publishingSeat === seat.id ? null : seat.id)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h10l4 4v14H5z" /><path d="M15 3v4h4" /><path d="M8 12h8M8 16h8" /></svg>
                </button>
              {/if}
              {#if canOutfitAgain(gameState, explorer)}
                <!-- Back to the chart while the expedition is in port as bought (prompt 120). -->
                <button class="reorganise" data-testid="outfit-again-{seat.id}" aria-label="Back to outfitting the expedition" aria-pressed={outfitAgain === seat.id} onclick={() => (outfitAgain = outfitAgain === seat.id ? null : seat.id)}>
                  <Icon name="anchor" size="1.3em" />
                </button>
              {/if}
              {#if gameState.turn.movement}
                {@const mv = gameState.turn.movement}
                <span class="movement" data-testid="movement-{seat.id}" data-mode={mv.mode} data-left={mv.halted ? 0 : mv.points - mv.spent} aria-label="{mv.mode}: {mv.halted ? 0 : mv.points - mv.spent} of {mv.points} movement points left">
                  <Icon name={mv.mode === 'canoe' ? 'canoes' : mv.mode === 'mounted' ? 'horses' : 'bearers'} size="1.2em" />
                  {#each Array(mv.points) as _, i (i)}<span class="pip" class:used={i < mv.spent || mv.halted}></span>{/each}
                </span>
              {/if}
              {#if gameState.turn.phase === 'act' && !gameState.turn.moved && researchPending(explorer).length}
                <span class="research" data-testid="research-{seat.id}">
                  {#each researchPending(explorer) as sp (sp)}
                    <button class="study" data-testid="research-{sp}-{seat.id}" aria-label="Spend the turn on {sp} in this hex" onclick={() => perform(seat.id, sp)}><Icon name={sp} size="1.3em" /></button>
                  {/each}
                </span>
              {/if}
              {#if explorer.location.kind === 'captive' && gameState.turn.phase === 'act' && explorer.specialties.some((sp) => sp === 'evangelism' || sp === 'medicine')}
                <span class="research" data-testid="captive-works-{seat.id}">
                  {#each explorer.specialties.filter((sp) => sp === 'evangelism' || sp === 'medicine') as sp (sp)}
                    <button class="study" data-testid="specialty-{sp}-{seat.id}" aria-label="{sp === 'evangelism' ? 'Preach to your captors' : 'Treat your captors'}" onclick={() => perform(seat.id, sp)}><Icon name={sp} size="1.3em" /></button>
                  {/each}
                </span>
              {/if}
              {#if sailingSeat === seat.id && poolable.length}
                <span class="pooling" data-testid="pooling-{seat.id}">
                  {#each poolable as other (other)}
                    <button class="pool" class:on={pooling.includes(other)} data-testid="pool-{other}-{seat.id}" aria-pressed={pooling.includes(other)} aria-label="{pooling.includes(other) ? 'Sail without' : 'Pool donations and sail with'} {other}" style="--colour:{colourFor(other)}" onclick={() => (pooling = pooling.includes(other) ? pooling.filter((s) => s !== other) : [...pooling, other])}><span class="dot"></span></button>
                  {/each}
                </span>
              {/if}
              {#if gameState.turn.phase === 'act' && !gameState.turn.moved}
                {#each joinable(seat.id) as other (other.seat)}
                  <button class="reorganise" data-testid="join-{other.seat}-{seat.id}" aria-label="Join forces with {other.seat}'s expedition" onclick={() => game?.append('expedition/joined', { seat: seat.id, with: other.seat })}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="3" /><circle cx="16" cy="8" r="3" /><path d="M2 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M12 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2" /></svg>
                  </button>
                {/each}
              {/if}
              {#if party && gameState.turn.phase === 'act' && explorer.location.kind !== 'captive'}
                <button class="reorganise" data-testid="split-{seat.id}" aria-label="Leave the joint expedition with a share" aria-pressed={splittingSeat === seat.id} onclick={() => (splittingSeat = splittingSeat === seat.id ? null : seat.id)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="8" r="3" /><circle cx="17" cy="8" r="3" /><path d="M2 20v-2a5 5 0 0 1 5-5M22 20v-2a5 5 0 0 0-5-5" /><path d="M9 15l6 6M15 15l-6 6" /></svg>
                </button>
              {/if}
              {#if (explorer.chart || party) && gameState.turn.phase === 'act' && portOf(explorer)}
                <button class="reorganise" data-testid="sail-home-{seat.id}" aria-label="Dismiss the expedition and sail home to Europe" onclick={() => sailHome(seat)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17h18l-2 4H5z" /><path d="M12 3v14" /><path d="M12 3c-4 2-6 5-6 9h6" /><path d="M12 6c3 1 5 3 5 6h-5" /></svg>
                </button>
              {/if}
              {#if chartOf(gameState, explorer) && gameState.turn.phase === 'act' && explorer.location.kind !== 'captive' && standingHex(explorer)}
                <button class="reorganise" data-testid="reorganise-{seat.id}" aria-label="The camp: reorganise the expedition, use the caches here" aria-pressed={reorganisingSeat === seat.id} onclick={() => (reorganisingSeat = reorganisingSeat === seat.id ? null : seat.id)}>
                  <Icon name="cache" size="60%" />
                </button>
              {/if}
              <TurnControls
                seat={seat.id}
                phase={gameState.turn.phase}
                onend={() => endTurn(seat)}
                done={!optionsLeft}
                europe={explorer.location.kind === 'europe'}
                ending={sailingOff === seat.id}
                onundo={gameState.undo?.seat === seat.id ? () => game?.append('turn/undone', { seat: seat.id, eventId: gameState.undo!.eventId }) : null}
              />
            {/if}
          {/if}
        {:else}
          {@const fallen = fallenAt(gameState, seat.id)}
          {#if fallen?.fate}
            <span class="obituary" data-testid="fate-{seat.id}" data-fate={fallen.fate.kind} aria-label="The explorer {fallen.fate.cause}">{fallen.fate.cause}</span>
          {/if}
          {#if gameState.turn}
            <Tally seat={seat.id} points={scoreOf(gameState, seat.id as SeatId)} />
          {/if}
          {#if gameState.ended}
            <!-- The game is over: the standings are in the middle of the table; nothing more is commissioned until it continues. -->
          {:else if gameState.turn && gameState.turn.current === seat.id && explorerSeats(gameState).some((s) => s !== seat.id)}
            <!-- The seat's turn goes on after the explorer's death or retirement, so the rail can be read; it ends like any other. -->
            <TurnControls seat={seat.id} phase="act" onend={() => endTurn(seat)} onundo={gameState.undo?.seat === seat.id ? () => game?.append('turn/undone', { seat: seat.id, eventId: gameState.undo!.eventId }) : null} />
          {:else}
            <ExplorerSetup seat={seat.id} oncommission={(specialties) => commission(seat, specialties)} />
          {/if}
        {/if}
      {/snippet}
      {#snippet log()}
        <!-- The rail's second section (prompt 35): the seat's log in its outlined box, inward of the status row; nothing before the game starts. -->
        <RollLog seat={seat.id} turns={turnsOf(seat.id)} current={gameState.turn?.current === seat.id} expanded={logOpenSeat === seat.id} ontoggle={() => (logOpenSeat = logOpenSeat === seat.id ? null : seat.id)} oncorrect={(roll, anchor) => openDieMenu(seat, roll, anchor)} />
      {/snippet}
    </SeatRail>
  {/each}

  <div class="corner" data-e2e-status-area>
    <div class="status" role="status" data-status={status} aria-label="Connection status">
      <span class="dot"></span>
    </div>
    <span class="code" data-testid="room-code" aria-label="Room code">{gameState.gameId ?? ''}</span>
  </div>
  <!-- A gear at the north-west and the south-east corner of the board, so a player at any edge reaches one; each opens the options turned its way. -->
  <button class="gear nw" data-testid="options-nw" aria-label="Options (screen size, phones, ending the game)" aria-pressed={options === 'nw'} style="left:{inset.left + target * 0.3}px; top:{inset.top + target * 0.3}px" onclick={() => (options = options === 'nw' ? null : 'nw')}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
  </button>
  <button class="gear se" data-testid="options-se" aria-label="Options (screen size, phones, ending the game)" aria-pressed={options === 'se'} style="right:{inset.right + target * 0.3}px; bottom:{inset.bottom + target * 0.3}px" onclick={() => (options = options === 'se' ? null : 'se')}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
  </button>
  {#if options}
    <OptionsPanel {seats} {qr} {diagonal} mmPerPx={k} running={Boolean(gameState.turn) && !gameState.ended} dice={diceMode} rotation={options === 'nw' ? 180 : 0} short={viewport.h < target * 23} onclose={() => (options = null)} ondiagonal={setDiagonal} ondice={setDiceMode} onend={endByAgreement} />
  {/if}
  <!-- The status line beside the north-west gear (prompt 32): the capture, the version, the build, an update waiting. -->
  <StatusLine left={inset.left + target * 1.5} top={inset.top + target * 0.3} height={target} />
</main>

<style>
  :global(body) {
    margin: 0;
    overflow: hidden;
    background: #1c2a2e;
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    --ink: #1c2a2e;
    --paper: #e8d8b0;
    --accent: #c9a24a;
  }
  main {
    position: relative;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    color: var(--paper);
    font-size: calc(1rem * var(--scale));
  }
  .board {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    align-content: center;
    gap: 1rem;
    pointer-events: none;
  }
  .start {
    position: absolute;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    width: calc(var(--target) * 2);
    height: calc(var(--target) * 2);
    border-radius: 50%;
    border: 4px solid var(--paper);
    background: var(--accent);
    color: var(--ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .start svg {
    width: 60%;
    fill: currentColor;
  }
  .limit,
  .limit-chooser {
    position: absolute;
    left: 50%;
    translate: -50% 0;
    display: inline-flex;
    align-items: center;
    gap: calc(var(--gap) * 0.5);
    padding: calc(var(--gap) * 0.3) calc(var(--gap) * 0.6);
    border-radius: 999px;
    background: var(--ink);
    border: 2px solid var(--accent);
    color: var(--paper);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-weight: 700;
    font-size: calc(var(--target) * 0.36);
  }
  .limit {
    /* The button under the start control reads the length of the game (prompt 63); the chooser opens beneath it. */
    top: calc(50% + var(--target) * 1.4);
    min-height: var(--target);
    padding: 0 var(--gap);
    cursor: pointer;
  }
  .limit[aria-expanded='true'] {
    background: var(--accent);
    color: var(--ink);
  }
  .limit-chooser {
    top: calc(50% + var(--target) * 2.7);
  }
  .limit-chooser button {
    min-width: var(--target);
    height: var(--target);
    border-radius: 999px;
    border: 2px solid var(--paper);
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    cursor: pointer;
  }
  .limit-chooser .none[aria-pressed='true'],
  .limit-chooser .done {
    background: var(--accent);
  }
  .limit-chooser .rounds {
    min-width: 1.6em;
    text-align: center;
  }
  /* The piles sit in the sea at the board's top-right corner, inside the rails, where no seat's rail reaches. */
  /* Cards on their way from the deck (prompt 95): the panel that will show them keeps its place, unseen, until they land. */
  .landing {
    display: contents;
  }
  /* A card dealt and not yet turned up, at the rail: its back, the size of the cards beside it. */
  .card-down {
    width: calc(var(--target) * 1.15);
    height: calc(var(--target) * 1.6);
    border-radius: 6px;
    box-sizing: border-box;
    border: 2px solid var(--paper);
    background: repeating-linear-gradient(45deg, #5b4a2a 0 6px, #4a3c22 6px 12px);
  }
  /* "<player> sets sail for Durban" (prompt 105): read for its two seconds, fading through the last part of them. */
  .sail-notice {
    margin: 0;
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-size: calc(var(--target) * 0.42);
    font-weight: 700;
    white-space: nowrap;
  }
  :global([data-testid^='sail-notice-edge-']) {
    pointer-events: none;
    animation: sail-notice-fade var(--ms, 2000ms) ease-in forwards;
  }
  :global([data-testid^='sail-notice-edge-']:has(.held)) {
    animation: none;
  }
  @keyframes sail-notice-fade {
    0%, 70% { opacity: 1; }
    100% { opacity: 0; }
  }
  .landing[data-landing='true'] {
    visibility: hidden;
  }
  .deck-area {
    position: absolute;
    right: calc(var(--inset-right) + var(--gap));
    top: calc(var(--inset-top) + var(--gap));
  }
  .turn-marker {
    display: inline-flex;
    border-radius: 999px;
    padding: 3px;
    border: 3px solid transparent;
    background: none;
    font: inherit;
    color: inherit;
    margin: 0;
  }
  button.turn-marker {
    cursor: pointer;
  }
  .party {
    display: inline-flex;
    align-items: center;
    gap: 0.2em;
    margin-left: var(--gap);
    padding: 0.15em 0.5em;
    border-radius: 999px;
    border: 2px solid var(--accent);
    color: var(--paper);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-weight: 700;
    font-size: calc(var(--target) * 0.3);
  }
  .party .leader {
    width: 0.9em;
    height: 0.9em;
    border-radius: 50%;
    background: var(--colour);
    border: 2px solid var(--paper);
  }
  .pooling {
    display: inline-flex;
    gap: calc(var(--gap) * 0.4);
    margin-left: var(--gap);
  }
  .pool {
    width: var(--target);
    height: var(--target);
    border-radius: 50%;
    border: 3px solid var(--paper);
    background: transparent;
    display: grid;
    place-items: center;
    cursor: pointer;
    opacity: 0.55;
  }
  .pool.on {
    opacity: 1;
    background: var(--accent);
  }
  .pool .dot {
    width: 55%;
    height: 55%;
    border-radius: 50%;
    background: var(--colour);
    border: 2px solid var(--paper);
  }
  .obituary {
    margin-left: var(--gap);
    flex-shrink: 0;
    max-width: calc(var(--target) * 5);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-size: calc(var(--target) * 0.3);
    line-height: 1.2;
    color: #e7b4a8;
  }
  .turn-marker[data-current='true'] {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--ink), 0 0 12px var(--accent);
  }
  .hand {
    display: inline-flex;
    gap: calc(var(--gap) * 0.6);
    margin-left: var(--gap);
  }
  .hand.crowded {
    gap: 0;
  }
  .hand.crowded > :global(:not(:first-child)) {
    margin-left: calc(var(--target) * -1 * var(--overlap));
  }
  .reorganise {
    width: var(--target);
    height: var(--target);
    margin-left: var(--gap);
    border-radius: 50%;
    border: 3px solid var(--ink);
    background: var(--paper);
    color: var(--ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .reorganise[aria-pressed='true'] {
    background: var(--accent);
  }
  .reorganise svg {
    width: 60%;
    height: 60%;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .research {
    display: inline-flex;
    gap: calc(var(--gap) * 0.4);
    margin-left: var(--gap);
  }
  .study {
    width: var(--target);
    height: var(--target);
    border-radius: 50%;
    border: 3px solid var(--paper);
    background: var(--accent);
    color: var(--ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .movement {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-left: var(--gap);
    color: var(--paper);
  }
  .pip {
    width: 0.5em;
    height: 0.5em;
    border-radius: 50%;
    background: var(--accent);
    border: 1px solid var(--ink);
  }
  .pip.used {
    background: transparent;
    border-color: var(--paper);
    opacity: 0.5;
  }
  .money {
    margin-left: var(--gap);
    padding: 0.15em 0.5em;
    border-radius: 999px;
    background: var(--paper);
    color: var(--ink);
    font-weight: 700;
    font-size: calc(var(--target) * 0.36);
  }
  .scrim {
    position: absolute;
    inset: 0;
    z-index: 5;
    background: rgba(28, 42, 46, 0.35);
    transition: background 200ms;
  }
  /* While a direction is played out on the board (prompt 68) the table is still held but not dimmed. */
  .scrim.clear {
    background: transparent;
  }
  .dock-area {
    /* Parked, it sits under the seats' panels (the outfitting chart reaches the corner); centred, above the scrim. */
    position: absolute;
  }
  .menu-scrim {
    position: absolute;
    inset: 0;
    z-index: 7;
  }
  .menu-layer {
    position: absolute;
    z-index: 8;
    translate: -50% -50%;
  }
  .notice {
    display: grid;
    gap: calc(var(--gap) * 0.6);
    width: calc(var(--target) * 9);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
  }
  .notice .title {
    margin: 0;
    font-size: calc(var(--target) * 0.42);
    font-weight: 700;
    line-height: 1.2;
  }
  .notice .why {
    margin: 0;
    font-size: calc(var(--target) * 0.3);
    line-height: 1.3;
  }
  .carry-on {
    justify-self: end;
    height: var(--target);
    padding: 0 calc(var(--gap) * 1.2);
    border: 2px solid var(--ink);
    border-radius: 8px;
    background: var(--accent);
    color: var(--ink);
    font: inherit;
    font-size: calc(var(--target) * 0.3);
    font-weight: 700;
    cursor: pointer;
  }
  /* Two answers to a question asked at the edge (prompt 120): the way back in paper, the way on in the accent. */
  .notice .choices {
    justify-self: end;
    display: inline-flex;
    gap: var(--gap);
  }
  .carry-on.back {
    background: var(--paper);
  }
  /* The dicecam's picture in the middle stands down while the board plays out a direction (prompt 68). */
  .dock-area {
    transition: opacity 200ms;
  }
  .dock-area[data-faded='true'] {
    opacity: 0.08;
    pointer-events: none;
  }
  .dock-area[data-raised='true'] {
    z-index: 6;
  }
  .gear {
    /* Above every scrim and panel (prompt 59): the options, and ending the game, are reachable while the table is held. */
    position: absolute;
    z-index: 9;
    width: var(--target);
    height: var(--target);
    border-radius: 50%;
    border: 3px solid var(--ink);
    background: var(--paper);
    color: var(--ink);
    display: grid;
    place-items: center;
    cursor: pointer;
    opacity: 0.85;
  }
  .gear[aria-pressed='true'] {
    background: var(--accent);
  }
  .gear svg {
    width: 60%;
    height: 60%;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .corner {
    position: absolute;
    left: 0.5rem;
    bottom: 0.25rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .code {
    letter-spacing: 0.3em;
    font-size: 0.8rem;
    opacity: 0.6;
  }
  .status {
    width: 0.8rem;
    height: 0.8rem;
  }
  .dot {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    background: #6a7;
  }
  .status[data-status='syncing'] .dot { background: #cb5; }
  .status[data-status='offline'] .dot { background: #c55; }
</style>
