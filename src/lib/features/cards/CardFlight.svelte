<script lang="ts">
  // One card in the air (PROMPTS.md, prompts 95 and 100): from the deck to the turn record of the player who drew
  // it, along the arc that flight.ts describes, face down. It is drawn above everything and takes no taps; when it
  // lands it is gone, and a card lies face down in its place for the player to turn over (CardWaiting).
  import { onMount } from 'svelte';
  import CardBack from './CardBack.svelte';
  import { flightPose, type Point } from './flight';

  interface Props {
    seat: string;
    from: Point;
    to: Point;
    /** The card's length on the table, as the deck's. */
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
  data-turn={Math.round(pose.turn)}
  aria-hidden="true"
  style="width:{width}px; left:{pose.x}px; top:{pose.y}px; transform:translate(-50%, -50%) rotate({pose.turn}deg) scale({pose.scale})"
>
  <CardBack />
</div>

<style>
  .flight {
    position: absolute;
    z-index: 8;
    aspect-ratio: 825 / 565;
    pointer-events: none;
    filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.45));
  }
</style>
