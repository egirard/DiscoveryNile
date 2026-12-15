<script lang="ts">
  // A card drawn, landed face down on its player's turn record (PROMPTS.md, prompt 100): it waits there, turned to
  // its player, until tapped; a disaster card turns over by itself after five seconds (prompt 127). Then it turns over (prompt 102): what the card says is on its hidden side, so it is
  // read as the card comes round, and as it turns the card travels and grows into the panel that will show it at
  // the player's edge, ending exactly where that panel stands. It lies above the scrims that hold the table for a
  // disaster card or the roll for first player, since turning it over is the thing to do.
  import { onMount, tick } from 'svelte';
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
    /** The panel that will show the card, standing unseen in its place; null when there is none to turn into. */
    target?: () => HTMLElement | null;
    /** Stop the turn at this moment of it (0 to 1) until a `card-turn:next` event on the window; null to turn in its own time. */
    hold?: number | null;
    /** Turn over as soon as it has landed, without a tap: a hand dealt is not kept face down (prompt 120). */
    auto?: boolean;
    /** Turn over without a tap after `ms` (`hold`: at a `card-reveal:next` event on the window); null to wait for the tap. */
    reveal?: { ms: number; hold: boolean } | null;
    /** The card has turned over: show it. */
    onturned: () => void;
  }
  let { seat, at, width, facing, count, target, auto = false, reveal = null, hold = null, onturned }: Props = $props();
  const height = $derived((width * 565) / 825);
  let turning = $state(false);
  /** The panel turned into: its centre on the page and its own size, and a copy of it for the card's hidden side. */
  let into = $state<{ x: number; y: number; w: number; h: number; face: HTMLElement } | null>(null);
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    onturned();
  }
  async function turn() {
    if (turning) return;
    const panel = target?.() ?? null;
    if (panel && panel.offsetWidth > 0) {
      const r = panel.getBoundingClientRect();
      const face = panel.cloneNode(true) as HTMLElement;
      // The copy is only a picture of the panel: no test finds it, nothing in it is tapped.
      for (const n of [face, ...face.querySelectorAll<HTMLElement>('[data-testid]')]) n.removeAttribute('data-testid');
      face.removeAttribute('data-e2e-fit');
      face.setAttribute('aria-hidden', 'true');
      face.inert = true;
      face.style.cssText = `position:absolute; left:0; top:0; margin:0; transform:none; box-sizing:border-box; width:${panel.offsetWidth}px; height:${panel.offsetHeight}px; opacity:1; box-shadow:none; pointer-events:none`;
      into = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: panel.offsetWidth, h: panel.offsetHeight, face };
    }
    turning = true;
    await tick();
    if (hold === null) setTimeout(finish, TURN_OVER_MS);
  }
  const placed = (node: HTMLElement, face: HTMLElement) => {
    node.appendChild(face);
  };
  onMount(() => {
    if (auto) void turn();
    if (hold === null) return;
    addEventListener('card-turn:next', finish);
    return () => removeEventListener('card-turn:next', finish);
  });
  $effect(() => {
    if (!reveal) return;
    const over = () => void turn();
    if (reveal.hold) {
      addEventListener('card-reveal:next', over);
      return () => removeEventListener('card-reveal:next', over);
    }
    const t = setTimeout(over, reveal.ms);
    return () => clearTimeout(t);
  });
</script>

{#if turning && into}
  <div
    class="turning-card"
    class:held={hold !== null}
    data-testid="card-turning-{seat}"
    data-hold={hold ?? ''}
    aria-hidden="true"
    style="width:{into.w}px; height:{into.h}px; --fx:{at.x}px; --fy:{at.y}px; --tx:{into.x}px; --ty:{into.y}px; --sx:{width / into.w}; --sy:{height / into.h}; --facing:{facing}deg; --ms:{TURN_OVER_MS}ms; --at:{hold ?? 0}"
  >
    <div class="turner">
      <div class="side back"><span class="fill" style="width:{width}px; transform:scale({into.w / width}, {into.h / height})"><CardBack /></span></div>
      <div class="side front" data-testid="card-face-{seat}" use:placed={into.face}></div>
    </div>
  </div>
{:else}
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
{/if}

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
  /* With no panel to turn into, the back swings away edge-on and the card is shown as it goes. */
  .turning .card {
    animation: turn-away var(--ms) ease-in forwards;
  }
  .turning .under {
    opacity: 0;
  }
  @keyframes turn-away {
    from { transform: rotateY(0deg); }
    to { transform: rotateY(90deg); }
  }
  /* Turning into its panel: the box is the panel's own, carried from the card's place to the panel's, shrunk to
     the card at the start and its full size at the end, and turned over on the way. */
  .turning-card {
    position: absolute;
    z-index: 8;
    left: var(--fx);
    top: var(--fy);
    translate: -50% -50%;
    rotate: var(--facing);
    perspective: 1400px;
    pointer-events: none;
    filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.45));
    animation: carry var(--ms) ease-in-out forwards;
  }
  .turner {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    animation: turn-over var(--ms) ease-in-out forwards;
  }
  .held,
  .held .turner {
    animation-play-state: paused;
    animation-delay: calc(var(--ms) * var(--at) * -1);
  }
  .side {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
  }
  .front {
    transform: rotateY(180deg);
  }
  .fill {
    display: block;
    transform-origin: 0 0;
  }
  @keyframes carry {
    from { left: var(--fx); top: var(--fy); }
    to { left: var(--tx); top: var(--ty); }
  }
  @keyframes turn-over {
    from { transform: scale(var(--sx), var(--sy)) rotateY(0deg); }
    to { transform: scale(1, 1) rotateY(180deg); }
  }
</style>
