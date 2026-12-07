<script lang="ts">
  // The random terrain table beside the hex being explored (PROMPTS.md, prompt 108): the faces 1 to 6 and what
  // each gives this hex, turned to the player who throws. The die in, its row is marked and the others stand back;
  // a terrain that rolls again opens a second table beside the first, marked in its turn. It is only read, never
  // tapped, and stands on the side of its hex away from its player's panels, kept inside the screen.
  import { tick } from 'svelte';
  import { capital, terrainName } from './generate';
  import type { TerrainTable } from './terrain-table';

  interface Rect { x: number; y: number; w: number; h: number }
  interface Props {
    table: TerrainTable;
    /** Degrees the player is turned by. */
    rotation: number;
    viewport: { w: number; h: number };
    /** Where the player's own panels stand along the screen, as a fraction of its width; the table takes the other side of its hex. A seat at the left or right edge gives 0 or 1. */
    seatAt: number;
    /** Where the table stands on the page, for the panels to stand clear of it; null when it goes. */
    onplace?: (rect: Rect | null) => void;
  }
  let { table, rotation, viewport, seatAt, onplace }: Props = $props();
  let w = $state(0);
  let h = $state(0);
  let hex = $state<Rect | null>(null);
  $effect(() => {
    void table.hex;
    void viewport.w;
    void viewport.h;
    void tick().then(() => {
      const r = document.querySelector(`[data-testid="hex-${table.hex}"]`)?.getBoundingClientRect();
      hex = r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
    });
  });
  const place = $derived.by(() => {
    if (!hex || !w || !h) return null;
    const sideways = Math.abs(rotation % 180) === 90;
    const bw = sideways ? h : w;
    const bh = sideways ? w : h;
    const cx = hex.x + hex.w / 2;
    const cy = hex.y + hex.h / 2;
    const pad = 8;
    // On the side of the hex away from the player's panels, unless the screen ends there.
    const beside = (side: number) => cx + side * (hex!.w * 0.9 + bw / 2);
    const fits = (at: number) => at - bw / 2 >= pad && at + bw / 2 <= viewport.w - pad;
    const away = cx >= seatAt * viewport.w ? 1 : -1;
    const x = fits(beside(away)) ? beside(away) : fits(beside(-away)) ? beside(-away) : Math.min(viewport.w - bw / 2 - pad, Math.max(bw / 2 + pad, beside(away)));
    const y = Math.min(viewport.h - bh / 2 - pad, Math.max(bh / 2 + pad, cy));
    // The panels stand clear of the table and of its hex together, so the hex is never hidden as the table opens.
    const left = Math.min(x - bw / 2, hex.x);
    const top = Math.min(y - bh / 2, hex.y);
    return { x, y, rect: { x: left, y: top, w: Math.max(x + bw / 2, hex.x + hex.w) - left, h: Math.max(y + bh / 2, hex.y + hex.h) - top } };
  });
  $effect(() => {
    onplace?.(place?.rect ?? null);
  });
  $effect(() => () => onplace?.(null));
  const name = (t: string) => capital(terrainName(t));
</script>

<div
  class="terrain-table"
  class:placed={place !== null}
  data-testid="terrain-table"
  data-hex={table.hex}
  data-seat={table.seat}
  data-rolled={table.rolled ?? ''}
  data-live={table.live}
  role="status"
  aria-label="The terrain table for the hex explored"
  bind:offsetWidth={w}
  bind:offsetHeight={h}
  style="left:{place?.x ?? 0}px; top:{place?.y ?? 0}px; --rotation:{rotation}deg"
>
  <div class="column" data-testid="terrain-table-first">
    <p class="heading">Terrain: roll a D6</p>
    <ol>
      {#each table.rows as row (row.face)}
        <li class:chosen={table.rolled === row.face} class:passed={table.rolled !== null && table.rolled !== row.face} data-testid="terrain-row-{row.face}" data-terrain={row.terrain} data-chosen={table.rolled === row.face}>
          <span class="face">{row.face}</span>
          <span class="what">{name(row.terrain)}{#if row.note}{" "}<small>({row.note})</small>{/if}</span>
          {#if row.again}<span class="again" data-testid="terrain-row-again-{row.face}" aria-label="then roll again">+ D6</span>{/if}
        </li>
      {/each}
    </ol>
  </div>
  {#if table.mixed}
    <div class="column" data-testid="terrain-table-mixed" data-rolled={table.mixed.rolled ?? ''}>
      <p class="heading">{table.mixed.heading} Roll a D6</p>
      <ol>
        {#each table.mixed.rows as row (row.face)}
          <li class:chosen={table.mixed.rolled === row.face} class:passed={table.mixed.rolled !== null && table.mixed.rolled !== row.face} data-testid="terrain-mixed-row-{row.face}" data-terrain={row.terrain} data-chosen={table.mixed.rolled === row.face}>
            <span class="face">{row.face}</span>
            <span class="what">{name(row.terrain)}</span>
          </li>
        {/each}
      </ol>
    </div>
  {/if}
</div>

<style>
  .terrain-table {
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
    white-space: nowrap;
    pointer-events: none;
    transform: translate(-50%, -50%) rotate(var(--rotation));
    visibility: hidden;
  }
  .terrain-table.placed {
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
