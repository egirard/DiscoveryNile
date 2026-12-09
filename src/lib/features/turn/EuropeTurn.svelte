<script lang="ts">
  // The turn in Europe at the player's edge (PROMPTS.md, prompt 105). The hand lies in one row, its worth in a
  // circle at the bottom left, the controls to sail or wait at the right (prompt 120). Over the limit, a tap on a card discards it. The turn's card is dealt face down at
  // the end of the row and turns up at a tap (or by itself, the table's doing). With every card up the player
  // sails or waits: the hourglass ends the turn at one tap; the ship lists where the hand may sail, each port a
  // free ticket is held for and "Elsewhere" for the fare, and a name tapped here or a port on the map books it.
  import { card as lookup, type CardId } from '$features/cards/deck';
  import { BOARD } from '$features/map/manifest';
  import CardBack from '$features/cards/CardBack.svelte';
  import type { Destination } from './europe';

  interface Props {
    seat: string;
    hand: CardId[];
    /** Money the hand is worth (with what companions pool, while sailing). */
    total: number;
    /** Cards dealt and not yet turned up; of those, the ones still in the air have an empty place. */
    faceDown?: CardId[];
    inFlight?: CardId[];
    /** Cards to discard before the turn's card is dealt; 0 when the hand is within the limit. */
    over?: number;
    /** Where the hand may sail; null when it may sail nowhere. */
    sail?: { free: Destination[]; elsewhere: { fare: number; affordable: boolean } } | null;
    sailing?: boolean;
    /** "Elsewhere" was tapped: the port is picked on the map. */
    elsewhere?: boolean;
    ondiscard: (id: CardId) => void;
    onturn: (id: CardId) => void;
    onwait: () => void;
    onsail: () => void;
    onstay: () => void;
    ondestination: (d: Destination) => void;
    onelsewhere: () => void;
  }
  let { seat, hand, total, faceDown = [], inFlight = [], over = 0, sail = null, sailing = false, elsewhere = false, ondiscard, onturn, onwait, onsail, onstay, ondestination, onelsewhere }: Props = $props();
  // A card that lay face down comes round as it is turned up; the cards that were up all along just lie there.
  let turnedUp = $state<CardId[]>([]);
  let lay: CardId[] = [];
  $effect(() => {
    const down = faceDown;
    const up = lay.filter((id) => !down.includes(id));
    lay = [...down];
    if (up.length) turnedUp = [...turnedUp, ...up];
  });
  const stage = $derived(over > 0 ? 'discard' : faceDown.length ? 'dealt' : sailing ? 'sailing' : 'ready');
  // One row whatever the hand (a hand swollen by publication overlaps its cards): twelve targets at most.
  const CARD = 1.8;
  const step = $derived(hand.length > 1 ? Math.min(CARD + 0.15, (12 - CARD) / (hand.length - 1)) : CARD);
  const words = (id: CardId) => {
    const d = lookup(id).donation;
    return d.kind === 'money' ? `$${d.amount}` : d.kind === 'ticket' ? `a free ticket to ${BOARD.ports[d.port].name}` : 'no donation';
  };
  const heading = $derived(
    stage === 'discard' ? `Over five cards: tap ${over === 1 ? 'one' : over} to discard` : stage === 'dealt' ? 'A card is dealt: tap it to turn it up' : stage === 'sailing' ? (elsewhere ? 'Tap a port on the map' : 'Sail for…') : ''
  );
</script>

{#snippet face(id: CardId)}
  {@const c = lookup(id)}
  {@const d = c.donation}
  <span class="number">{c.number}</span>
  {#if d.kind === 'money'}
    <span class="amount">${d.amount}</span>
    {#if d.note}<span class="note">{d.note}</span>{/if}
  {:else if d.kind === 'ticket'}
    <svg class="art" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
      <path d="M9 6v12" stroke-dasharray="2 2" />
    </svg>
    <span class="port">Free: {BOARD.ports[d.port].name}</span>
  {:else}
    <span class="none">No donation</span>
  {/if}
{/snippet}

<div class="europe" data-testid="europe-turn-{seat}" data-stage={stage} data-count={hand.length} role="group" aria-label="The turn in Europe: {hand.length} cards worth ${total}">
  {#if heading}<p class="heading" data-testid="europe-heading-{seat}">{heading}</p>{/if}
  {#if stage !== 'sailing'}
    <ul class="row" data-testid="europe-row-{seat}" style="--step:{step}">
      {#each hand as id (id)}
        {@const down = faceDown.includes(id)}
        {@const kind = lookup(id).donation.kind}
        <li class="place" data-flying={inFlight.includes(id)}>
          {#if down}
            <button class="card flip down" data-testid="europe-card-{id}-{seat}" data-face="down" aria-label="A card dealt, face down: tap to turn it up" onclick={() => onturn(id)}>
              <span class="side"><span class="turned"><CardBack /></span></span>
            </button>
          {:else if stage === 'discard'}
            <button class="card up selectable {kind}" class:fresh={turnedUp.includes(id)} data-testid="europe-card-{id}-{seat}" data-face="up" data-kind={kind} aria-label="Discard {words(id)}" onclick={() => ondiscard(id)}>{@render face(id)}</button>
          {:else}
            <span class="card up {kind}" class:fresh={turnedUp.includes(id)} data-testid="europe-card-{id}-{seat}" data-face="up" data-kind={kind} aria-label={words(id)}>{@render face(id)}</span>
          {/if}
        </li>
      {/each}
    </ul>
  {:else if sail}
    <ul class="destinations" data-testid="destinations-{seat}">
      {#each sail.free as d (d.port)}
        <li><button class="destination" data-testid="destination-{d.port}-{seat}" data-fare="ticket" aria-label="Sail for {d.name} with the free ticket" onclick={() => ondestination(d)}>{d.name}: Free</button></li>
      {/each}
      <li>
        <button class="destination" class:on={elsewhere} data-testid="destination-elsewhere-{seat}" data-fare={sail.elsewhere.affordable ? 'cash' : 'none'} aria-pressed={elsewhere} aria-disabled={!sail.elsewhere.affordable} aria-label={sail.elsewhere.affordable ? `Sail elsewhere for $${sail.elsewhere.fare}: then tap a port on the map` : `Elsewhere costs $${sail.elsewhere.fare}: not enough raised`} onclick={() => sail.elsewhere.affordable && onelsewhere()}>Elsewhere: ${sail.elsewhere.fare}</button>
      </li>
    </ul>
  {/if}
  <div class="foot">
    <span class="total" data-testid="europe-total-{seat}" aria-label="The hand is worth ${total}">${total}</span>
    <span class="controls">
      {#if stage === 'ready'}
        {#if sail}
          <button class="round" data-testid="sail-{seat}" aria-label="Sail to Africa" onclick={onsail}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17h18l-2 4H5z" /><path d="M12 3v14" /><path d="M12 3c4 2 6 5 6 9H12" /><path d="M12 6c-3 1-5 3-5 6h5" /></svg>
          </button>
        {/if}
        <button class="round" data-testid="end-turn-{seat}" data-icon="hourglass" aria-label="Wait: end the turn in Europe" onclick={onwait}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12" /><path d="M6 21h12" /><path d="M7.5 3c0 5 4.5 6.5 4.5 9s-4.5 4-4.5 9" /><path d="M16.5 3c0 5-4.5 6.5-4.5 9s4.5 4 4.5 9" /><path d="M9.5 18.5h5" /></svg>
        </button>
      {:else if stage === 'sailing'}
        <button class="round cancel" data-testid="cancel-sail-{seat}" aria-label="Stay in Europe" onclick={onstay}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      {/if}
    </span>
  </div>
</div>

<style>
  .europe {
    display: grid;
    gap: calc(var(--gap) * 0.7);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    color: var(--ink);
  }
  .heading {
    margin: 0;
    font-size: calc(var(--target) * 0.34);
    font-weight: 700;
    line-height: 1.2;
  }
  .row {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
  }
  .place {
    width: calc(var(--target) * 1.8);
    height: calc(var(--target) * 1.8 * 825 / 565);
    flex: none;
    perspective: 900px;
  }
  .place + .place {
    margin-left: calc(var(--target) * (var(--step) - 1.8));
  }
  /* Its card is still in the air: the place is kept, empty. */
  .place[data-flying='true'] .card {
    visibility: hidden;
  }
  .card {
    position: relative;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: calc(var(--gap) * 0.3);
    box-sizing: border-box;
    border: 2px solid var(--ink);
    border-radius: 8px;
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    display: grid;
    place-items: center;
    align-content: center;
    gap: 3px;
    text-align: center;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.3);
  }
  /* A card turned up comes round from its back. */
  .card.fresh {
    animation: turn-up 500ms ease-out;
  }
  @keyframes turn-up {
    from { transform: rotateY(-90deg); }
    to { transform: rotateY(0deg); }
  }
  .card.ticket {
    background: #d7e6c4;
  }
  .card.selectable {
    cursor: pointer;
    border-color: #a8372a;
    box-shadow: 0 0 0 2px #e7b4a8;
  }
  .card.down {
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    overflow: hidden;
  }
  .side {
    position: absolute;
    inset: 0;
  }
  /* The back is drawn the long way and stood on its end, as the deck's top card is. */
  .turned {
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(100% * 825 / 565);
    translate: -50% -50%;
    rotate: 90deg;
  }
  .number {
    position: absolute;
    left: 5px;
    top: 3px;
    font-size: calc(var(--target) * 0.2);
    font-weight: 700;
    opacity: 0.6;
  }
  .amount {
    font-size: calc(var(--target) * 0.5);
    font-weight: 700;
  }
  .note,
  .port,
  .none {
    font-size: calc(var(--target) * 0.24);
    line-height: 1.15;
  }
  .port {
    font-weight: 700;
  }
  /* A donor's long name stays inside the card. */
  .note {
    font-size: calc(var(--target) * 0.19);
    overflow-wrap: anywhere;
  }
  .none {
    opacity: 0.6;
  }
  .art {
    width: 55%;
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.8;
    stroke-linejoin: round;
  }
  .destinations {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: calc(var(--gap) * 0.5);
    min-width: calc(var(--target) * 5);
  }
  .destination {
    width: 100%;
    min-height: var(--target);
    padding: 0 calc(var(--gap) * 1.2);
    border: 3px solid var(--ink);
    border-radius: calc(var(--target) / 2);
    background: var(--accent);
    color: var(--ink);
    font: inherit;
    font-size: calc(var(--target) * 0.36);
    font-weight: 700;
    text-align: left;
    cursor: pointer;
  }
  .destination[data-fare='ticket'] {
    background: #d7e6c4;
  }
  .destination.on {
    box-shadow: 0 0 0 3px var(--paper), 0 0 0 6px var(--ink);
  }
  .destination[aria-disabled='true'] {
    opacity: 0.45;
    cursor: default;
  }
  .foot {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--gap);
    min-height: var(--target);
  }
  .controls {
    display: inline-flex;
    gap: var(--gap);
  }
  .round {
    width: var(--target);
    height: var(--target);
    padding: 0;
    border: 3px solid var(--ink);
    border-radius: 50%;
    background: var(--accent);
    color: var(--ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .round.cancel {
    background: var(--paper);
  }
  .round svg {
    width: 60%;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* The hand's worth, in a circle at the bottom left. */
  .total {
    min-width: calc(var(--target) * 1.5);
    height: calc(var(--target) * 1.5);
    padding: 0 calc(var(--gap) * 0.4);
    box-sizing: border-box;
    border: 3px solid var(--ink);
    border-radius: calc(var(--target) * 0.75);
    display: grid;
    place-items: center;
    font-size: calc(var(--target) * 0.42);
    font-weight: 700;
    background: #fffaf0;
  }
</style>
