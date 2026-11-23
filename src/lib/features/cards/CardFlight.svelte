<script lang="ts">
  // One card in the air (PROMPTS.md, prompt 95): from the deck to the player who drew it, along the arc and through
  // the flip that flight.ts describes. It is drawn above everything and takes no taps; when it lands it is gone, and
  // the cards it stood for are shown at the player's edge.
  import { onMount } from 'svelte';
  import CardBack from './CardBack.svelte';
  import { flightPose, type Point } from './flight';

  interface Props {
    seat: string;
    from: Point;
    to: Point;
    /** The card's width on the table, as the deck's. */
    width: number;
    /** Degrees the player it flies to is turned by. */
    facing: number;
    ms: number;
    delay: number;
    /** Stop at this moment of the flight and stay (a scenario's look at it); null to fly. */
    hold: number | null;
    onland: () => void;
  }
  let { seat, from, to, width, facing, ms, delay, hold, onland }: Props = $props();
  // svelte-ignore state_referenced_locally (a flight is made once: held or flown, never switched)
  let t = $state(hold ?? 0);
  const pose = $derived(flightPose(t, from, to, facing));

  onMount(() => {
    if (hold !== null) return;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now + delay;
      t = Math.min(1, Math.max(0, (now - start) / ms));
      if (t >= 1) onland();
      else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  });
</script>

<div
  class="flight"
  data-testid="card-flight-{seat}"
  data-seat={seat}
  data-t={t}
  data-flip={Math.round(pose.flip)}
  data-turn={Math.round(pose.turn)}
  aria-hidden="true"
  style="width:{width}px; left:{pose.x}px; top:{pose.y}px; transform:translate(-50%, -50%) rotate({pose.turn}deg) scale({pose.scale})"
>
  <div class="card" style="transform:rotateY({pose.flip}deg)">
    <span class="side back"><CardBack /></span>
    <span class="side front"></span>
  </div>
</div>

<style>
  .flight {
    position: absolute;
    z-index: 8;
    aspect-ratio: 801 / 541;
    pointer-events: none;
    perspective: 900px;
    filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.45));
  }
  .card {
    position: relative;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
  }
  .side {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
  }
  /* The face, before the card is read: paper within a ruled frame, as the cards at the edge are. */
  .front {
    transform: rotateY(180deg);
    border-radius: 5%/7.5%;
    background: var(--paper);
    border: 2px solid var(--ink);
    box-shadow: inset 0 0 0 4px var(--paper), inset 0 0 0 5px color-mix(in srgb, var(--ink) 45%, transparent);
    box-sizing: border-box;
  }
</style>
