<script lang="ts">
  // The box beside the hex (PROMPTS.md, prompts 108, 112 and 113): a column for each ask of the dice that concerns
  // the hex, turned to the player who throws. A single die's column lists the faces 1 to 6 and what each means; the
  // die in, its row is marked and the others stand back. A throw of several dice says how they are reckoned, and
  // once thrown shows the dice and what they came to. It is only read, never tapped, and stands on the side of its
  // hex away from its player's panels, kept inside the screen.
  import { tick } from 'svelte';
  import type { BoxColumn } from './roll-box';

  interface Rect { x: number; y: number; w: number; h: number }
  interface Props {
    hex: string;
    seat: string;
    columns: BoxColumn[];
    /** Degrees the player is turned by. */
    rotation: number;
    viewport: { w: number; h: number };
    /** Where the player's own panels stand along the screen, as a fraction of its width; the box takes the other side of its hex. A seat at the left or right edge gives 0 or 1. */
    seatAt: number;
    /** Where the box and its hex stand on the page, for the panels to stand clear of them; null when it goes. */
    onplace?: (rect: Rect | null) => void;
  }
  let { hex, seat, columns, rotation, viewport, seatAt, onplace }: Props = $props();
  let w = $state(0);
  let h = $state(0);
  let at = $state<Rect | null>(null);
  $effect(() => {
    void hex;
    void viewport.w;
    void viewport.h;
    void tick().then(() => {
      const r = document.querySelector(`[data-testid="hex-${hex}"]`)?.getBoundingClientRect();
      at = r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
    });
  });
  const place = $derived.by(() => {
    if (!at || !w || !h) return null;
    const sideways = Math.abs(rotation % 180) === 90;
    const bw = sideways ? h : w;
    const bh = sideways ? w : h;
    const cx = at.x + at.w / 2;
    const cy = at.y + at.h / 2;
    const pad = 8;
    // On the side of the hex away from the player's panels, unless the screen ends there.
    const beside = (side: number) => cx + side * (at!.w * 0.9 + bw / 2);
    const fits = (x: number) => x - bw / 2 >= pad && x + bw / 2 <= viewport.w - pad;
    const away = cx >= seatAt * viewport.w ? 1 : -1;
    const x = fits(beside(away)) ? beside(away) : fits(beside(-away)) ? beside(-away) : Math.min(viewport.w - bw / 2 - pad, Math.max(bw / 2 + pad, beside(away)));
    const y = Math.min(viewport.h - bh / 2 - pad, Math.max(bh / 2 + pad, cy));
    // The panels stand clear of the box and of its hex together, so the hex is never hidden as the box opens.
    const left = Math.min(x - bw / 2, at.x);
    const top = Math.min(y - bh / 2, at.y);
    return { x, y, rect: { x: left, y: top, w: Math.max(x + bw / 2, at.x + at.w) - left, h: Math.max(y + bh / 2, at.y + at.h) - top } };
  });
  $effect(() => {
    onplace?.(place?.rect ?? null);
  });
  $effect(() => () => onplace?.(null));
  const chosen = (c: BoxColumn, face: number) => c.rows !== null && c.rolled !== null && c.rolled[0] === face;
</script>

<div
  class="roll-box"
  class:placed={place !== null}
  data-testid="roll-box"
  data-hex={hex}
  data-seat={seat}
  data-columns={columns.length}
  role="status"
  aria-label="What the dice are rolled for in the hex"
  bind:offsetWidth={w}
  bind:offsetHeight={h}
  style="left:{place?.x ?? 0}px; top:{place?.y ?? 0}px; --rotation:{rotation}deg"
>
  {#each columns as c, i (c.key)}
    <div class="column" data-testid="roll-box-col-{i}" data-ask={c.heading} data-rolled={c.rolled?.join(',') ?? ''} data-live={c.rolled === null}>
      <p class="heading" data-testid="roll-box-heading-{i}">{c.heading}</p>
      {#if c.hint}<p class="hint" data-testid="roll-box-hint-{i}">{c.hint}</p>{/if}
      {#if c.rows}
        <ol>
          {#each c.rows as row (row.face)}
            <li class:chosen={chosen(c, row.face)} class:passed={c.rolled !== null && !chosen(c, row.face)} data-testid="roll-row-{i}-{row.face}" data-chosen={chosen(c, row.face)}>
              <span class="face">{row.face}</span>
              <span class="what">{row.text}{#if row.note}{' '}<small>({row.note})</small>{/if}</span>
              {#if row.again}<span class="again" data-testid="roll-row-again-{i}-{row.face}" aria-label="then roll again">+ D6</span>{/if}
            </li>
          {/each}
        </ol>
      {/if}
      {#if c.rolled && (!c.rows || c.result === null)}
        <p class="thrown" data-testid="roll-box-dice-{i}">{#each c.rolled as v, n (n)}<span class="face">{v}</span>{/each}</p>
      {/if}
      {#if c.rolled && c.result && !c.rows}
        <p class="result" data-testid="roll-box-result-{i}">{c.result}</p>
      {/if}
    </div>
  {/each}
</div>

<style>
  .roll-box {
    position: absolute;
    z-index: 6;
    display: flex;
    align-items: flex-start;
    gap: var(--gap);
    padding: calc(var(--gap) * 0.7);
    border: 3px solid var(--ink);
    border-radius: 10px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: 0 6px 18px rgb(0 0 0 / 0.45);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-size: calc(var(--target) * 0.27);
    pointer-events: none;
    transform: translate(-50%, -50%) rotate(var(--rotation));
    visibility: hidden;
  }
  .roll-box.placed {
    visibility: visible;
  }
  .heading {
    margin: 0 0 calc(var(--gap) * 0.4);
    font-size: calc(var(--target) * 0.22);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    opacity: 0.8;
  }
  .column {
    max-width: calc(var(--target) * 6.5);
  }
  .hint {
    margin: 0 0 calc(var(--gap) * 0.4);
    font-size: 0.9em;
  }
  .thrown {
    margin: calc(var(--gap) * 0.4) 0 0;
    display: flex;
    gap: calc(var(--gap) * 0.4);
  }
  .result {
    margin: calc(var(--gap) * 0.4) 0 0;
    padding: 2px calc(var(--gap) * 0.5);
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--accent);
    font-weight: 700;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
  }
  li {
    display: flex;
    align-items: center;
    gap: calc(var(--gap) * 0.6);
    padding: 2px calc(var(--gap) * 0.5);
    border: 2px solid transparent;
    border-radius: 6px;
  }
  .face {
    flex: none;
    width: 1.5em;
    height: 1.5em;
    display: grid;
    place-items: center;
    border: 2px solid var(--ink);
    border-radius: 4px;
    background: #fffaf0;
    font-weight: 700;
  }
  .what small {
    font-size: 0.8em;
    opacity: 0.8;
  }
  .again {
    flex: none;
    margin-left: auto;
    padding-left: calc(var(--gap) * 0.6);
    font-size: 0.8em;
    font-weight: 700;
    opacity: 0.7;
  }
  li.chosen {
    border-color: var(--ink);
    background: var(--accent);
    font-weight: 700;
  }
  li.passed {
    opacity: 0.45;
  }
</style>
