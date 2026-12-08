<script lang="ts" module>
  /**
   * Who rolls (prompt 93, one choice of three where two switches stood): the table itself; real dice,
   * read by the dicecam or tapped in face by face; or a tray the table draws, thrown by a tap.
   */
  export type DiceMode = 'table' | 'real' | 'tap';
</script>

<script lang="ts">
  // The options screen (PROMPTS.md, prompt 12): opened from a gear at the north-west or south-east
  // corner, so a player at any edge can reach one; turned toward the corner it was opened from. It
  // holds what is not part of play: the screen size (the diagonal that sizes everything physical),
  // the QR codes for joining or rejoining any seat from a phone, who rolls the dice, and ending the
  // game by agreement. No titles (prompt 93): each part is its controls, and says what it is by them.
  import type { Seat } from './seats';

  interface Props {
    seats: Seat[];
    qr: Record<string, { url: string; image: string }>;
    diagonal: number;
    mmPerPx: number;
    /** A game is under way, so it can be ended. */
    running: boolean;
    /** Who rolls the dice (PROMPTS.md, prompts 18, 66 and 93). */
    dice: DiceMode;
    /** 0 for the south-east gear (facing the bottom edge), 180 for the north-west one. */
    rotation: 0 | 180;
    /** The screen is too short for the sections one under another (a 15" laptop): they stand in two columns. */
    short?: boolean;
    onclose: () => void;
    ondiagonal: (inches: number) => void;
    ondice: (mode: DiceMode) => void;
    onend: () => void;
  }
  let { seats, qr, diagonal, mmPerPx, running, dice, rotation, short = false, onclose, ondiagonal, ondice, onend }: Props = $props();
  let confirming = $state(false);
  const set = (inches: number) => ondiagonal(Math.min(120, Math.max(5, Math.round(inches * 2) / 2)));
  // An ISO ID-1 card (85.6 × 54.0 mm) at the configured size: hold a bank card against it to check the diagonal.
  const cardW = $derived(85.6 / mmPerPx);
  const cardH = $derived(54 / mmPerPx);
</script>

<div class="options" data-testid="options-panel" data-rotation={rotation} data-diagonal={diagonal} data-columns={short ? 2 : 1} class:short data-e2e-fit style="--rotation:{rotation}deg">
  <div class="head">
    <button class="close" data-testid="options-close" aria-label="Close the options" onclick={onclose}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  </div>

  <section class="screen" data-testid="options-screen">
    <div class="row">
      <button data-testid="diagonal-less" aria-label="Screen one inch smaller" onclick={() => set(diagonal - 1)}>−</button>
      <span class="readout" data-testid="diagonal-readout" aria-label="Screen diagonal {diagonal} inches">{diagonal}"</span>
      <button data-testid="diagonal-more" aria-label="Screen one inch larger" onclick={() => set(diagonal + 1)}>+</button>
      <button class="preset" data-testid="diagonal-27" aria-pressed={diagonal === 27} aria-label="A 27 inch screen" onclick={() => set(27)}>27"</button>
      <button class="preset" data-testid="diagonal-55" aria-pressed={diagonal === 55} aria-label="A 55 inch screen" onclick={() => set(55)}>55"</button>
    </div>
    <div class="card" data-testid="calibration-card" aria-label="The outline of a bank card at the configured size: hold one against it" style="width:{cardW}px; height:{cardH}px">
      <span>bank card</span>
    </div>
  </section>

  <section class="phones" data-testid="options-phones">
    <div class="grid">
      {#each seats as seat (seat.id)}
        {#if qr[seat.id]}
          <!-- A picture to scan, not a link (prompt 104): a tap would take the table itself to the phone's page. -->
          <span class="qr" role="img" data-url={qr[seat.id].url} data-testid="options-qr-{seat.id}" aria-label="Scan with a phone to join or rejoin seat {seat.id}">
            <img src={qr[seat.id].image} alt="" />
            <span class="seat">{seat.id}</span>
          </span>
        {/if}
      {/each}
    </div>
  </section>

  <section class="dice" data-testid="options-dice" data-mode={dice}>
    <div class="row modes" role="radiogroup" aria-label="Who rolls the dice">
      <button class="mode" role="radio" data-testid="dice-mode-table" aria-checked={dice === 'table'} aria-label="The table rolls the dice itself" onclick={() => ondice('table')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="14" height="14" rx="2.5" /><circle class="pip" cx="7.5" cy="11.5" r="1.5" /><circle class="pip" cx="12.5" cy="16.5" r="1.5" /><path d="M19 2v5M16.5 4.5h5" /></svg>
        <span>Table rolls</span>
      </button>
      <button class="mode" role="radio" data-testid="dice-mode-real" aria-checked={dice === 'real'} aria-label="Real dice: the table asks for every roll, and the camera reads the tray or the face rolled is tapped" onclick={() => ondice('real')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z" /><circle cx="12" cy="13" r="3.5" /></svg>
        <span>Real dice</span>
      </button>
      <button class="mode" role="radio" data-testid="dice-mode-tap" aria-checked={dice === 'tap'} aria-label="Tap to roll: the table asks for every roll, and a tap on its dice tray throws" onclick={() => ondice('tap')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="12" height="12" rx="2.5" /><circle class="pip" cx="9" cy="9" r="1.5" /><path d="M13 13l8 3-3.5 1.5L16 21z" /></svg>
        <span>Tap to roll</span>
      </button>
    </div>
  </section>

  {#if running}
    <section class="end" data-testid="options-end">
      {#if confirming}
        <p class="note">All players agree? The game is over and the table is cleared: every seat empty, everything explored lost.</p>
        <div class="row">
          <button class="confirm" data-testid="end-game-yes" aria-label="Confirm: end the game by agreement" onclick={() => { confirming = false; onend(); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
          </button>
          <button class="cancel" data-testid="end-game-no" aria-label="Keep playing" onclick={() => (confirming = false)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      {:else}
        <button class="end-game" data-testid="end-game" aria-label="End this game by agreement of all players" onclick={() => (confirming = true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4" /><path d="M5 4h13l-3 4.5 3 4.5H5" /></svg>
          <span>End this game</span>
        </button>
      {/if}
    </section>
  {/if}
</div>

<style>
  .options {
    /* Above every scrim and panel, as the gears are (prompt 59). */
    position: absolute;
    z-index: 9;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    rotate: var(--rotation);
    width: calc(var(--target) * 9);
    max-height: calc(100vh - var(--target) * 2);
    /* Never cut off: a screen shorter than even the two columns scrolls the panel. */
    overflow: auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: calc(var(--gap) * 0.8);
    padding: var(--gap) calc(var(--gap) * 1.5);
    border-radius: calc(var(--target) * 0.4);
    border: 4px solid var(--accent);
    background: var(--ink);
    color: var(--paper);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    box-shadow: 0 0 calc(var(--target) * 0.6) rgba(0, 0, 0, 0.6);
  }
  /* A short screen (prompt 82): two columns, the screen size over ending the game, the phones over the dice. */
  .options.short {
    width: calc(var(--target) * 18);
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-areas: 'head head' 'screen phones' 'end dice';
    column-gap: calc(var(--gap) * 2.5);
  }
  .short .head {
    grid-area: head;
  }
  .short .screen {
    grid-area: screen;
  }
  .short .phones {
    grid-area: phones;
  }
  .short .dice {
    grid-area: dice;
  }
  .short .end {
    grid-area: end;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: flex-end;
  }
  /* With no titles, a rule parts one section from the next where they stand one under another. */
  .options:not(.short) section + section {
    padding-top: calc(var(--gap) * 0.8);
    border-top: 1px solid color-mix(in srgb, var(--paper) 30%, transparent);
  }
  .row {
    display: flex;
    align-items: center;
    gap: calc(var(--gap) * 0.6);
  }
  button {
    min-width: var(--target);
    height: var(--target);
    border-radius: 999px;
    border: 2px solid var(--paper);
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    font-size: calc(var(--target) * 0.36);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3em;
    padding: 0 0.5em;
  }
  button svg {
    width: calc(var(--target) * 0.55);
    height: calc(var(--target) * 0.55);
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .close {
    background: transparent;
    color: var(--paper);
    width: var(--target);
    padding: 0;
  }
  .preset[aria-pressed='true'] {
    background: var(--accent);
  }
  /* The three ways to roll, one of them chosen: the others stand hollow. */
  .modes {
    gap: calc(var(--gap) * 0.4);
  }
  .mode {
    flex: 1 1 0;
    padding: 0 0.3em;
    font-size: calc(var(--target) * 0.28);
    white-space: nowrap;
    background: transparent;
    color: var(--paper);
  }
  .mode[aria-checked='true'] {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--ink);
  }
  .mode svg .pip {
    fill: currentColor;
    stroke: none;
  }
  .readout {
    min-width: 2.4em;
    text-align: center;
    font-size: calc(var(--target) * 0.4);
    font-weight: 700;
  }
  .card {
    margin-top: calc(var(--gap) * 0.6);
    max-width: 100%;
    box-sizing: border-box;
    border: 2px dashed var(--paper);
    border-radius: 6px;
    display: grid;
    place-items: center;
    font-size: calc(var(--target) * 0.26);
    opacity: 0.8;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: calc(var(--gap) * 0.6);
  }
  .qr {
    display: grid;
    justify-items: center;
    gap: 2px;
    color: var(--paper);
    text-decoration: none;
    font-size: calc(var(--target) * 0.26);
  }
  .qr img {
    width: var(--qr);
    height: var(--qr);
    background: var(--paper);
    border-radius: 6px;
    padding: 4px;
    box-sizing: border-box;
  }
  .note {
    margin: 0 0 calc(var(--gap) * 0.5);
    font-size: calc(var(--target) * 0.3);
    line-height: 1.25;
  }
  .confirm {
    background: var(--accent);
  }
  .cancel {
    background: transparent;
    color: var(--paper);
  }
  .end-game {
    background: #a8372a;
    color: var(--paper);
    border-color: var(--paper);
  }
</style>
