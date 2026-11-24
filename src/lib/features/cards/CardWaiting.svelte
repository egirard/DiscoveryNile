<script lang="ts">
  // A card drawn, landed face down on its player's turn record (PROMPTS.md, prompt 100): it waits there, turned to
  // its player, until tapped; then it turns over and the card (or the hand dealt) is shown at the player's edge. It
  // lies above the scrims that hold the table for a disaster card or the roll for first player, since turning it
  // over is the thing to do.
  import CardBack from './CardBack.svelte';
  import { TURN_OVER_MS, type Point } from './flight';

  interface Props {
    seat: string;
    at: Point;
    /** The card's length on the table, as the deck's. */
    width: number;
    /** Degrees its player is turned by. */
    facing: number;
    /** How many cards it stands for: a hand dealt is a small pile. */
    count: number;
    /** The card has turned over: show it. */
    onturned: () => void;
  }
  let { seat, at, width, facing, count, onturned }: Props = $props();
  let turning = $state(false);
  function turn() {
    if (turning) return;
    turning = true;
    setTimeout(onturned, TURN_OVER_MS);
  }
</script>

<button
  class="waiting"
  class:turning
  data-testid="card-waiting-{seat}"
  data-count={count}
  data-turning={turning}
  aria-label={count === 1 ? 'A card drawn, face down: tap to turn it over' : `${count} cards drawn, face down: tap to turn them over`}
  style="width:{width}px; left:{at.x}px; top:{at.y}px; --facing:{facing}deg; --ms:{TURN_OVER_MS}ms"
  onclick={turn}
>
  {#each Array(Math.min(count, 4) - 1) as _, i (i)}
    <span class="under" style="--i:{Math.min(count, 4) - 1 - i}"></span>
  {/each}
  <span class="card"><CardBack /></span>
</button>

<style>
  .waiting {
    position: absolute;
    z-index: 8;
    aspect-ratio: 825 / 565;
    translate: -50% -50%;
    rotate: var(--facing);
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    perspective: 900px;
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.45));
  }
  .card,
  .under {
    position: absolute;
    inset: 0;
    display: block;
  }
  .under {
    translate: calc(var(--i) * 2px) calc(var(--i) * 2px);
    border-radius: 4%/6%;
    background: #d9c79a;
    border: 1px solid #4a3c22;
    box-sizing: border-box;
  }
  /* Turning over: the back swings away edge-on, and the card is shown as it goes. */
  .turning .card {
    animation: turn-over var(--ms) ease-in forwards;
  }
  .turning .under {
    opacity: 0;
  }
  @keyframes turn-over {
    from { transform: rotateY(0deg); }
    to { transform: rotateY(90deg); }
  }
</style>
