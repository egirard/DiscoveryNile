<svelte:options namespace="svg" />

<script lang="ts">
  // The features drawn over the hexes, shared by the table's board and the map editor (PROMPTS.md, prompt 52) so both
  // label the map alike: the rivers with their reach into the sea, a single hatch across the river at each cataract,
  // the drainage number and the name at each mouth, and the ports, each a brown square set half-way toward the sea
  // (clear of the terrain symbol in the middle of the hex) with its name in the water beside it, placed on the map
  // (art.ts PORT_LABELS) so it lies in the same sea whichever way the board is turned (prompt 53). Nothing here takes
  // a tap; the board's own controls lie under or over it. The table adds its port chooser through the snippets.
  import type { Snippet } from 'svelte';
  import { HATCH, MARK, cataractHatch, mouthLabelAt, nameSide, pointsOf, portAnchor, portLabel, riverLine, type Pt } from './art';
  import { seaward, type RawBoard } from './editor';
  import type { HexId } from './hex';

  interface Props {
    board: RawBoard;
    centre: (id: string) => Pt;
    radius: number;
    /** The transform that keeps text upright when the board is turned. */
    upright?: string;
    rotated?: boolean;
    /** A river drawn brighter (the editor's chosen river). */
    chosen?: string | null;
    /** Drawn under a port's mark, and over its name, in the upright frame (the table's chooser halo, fare and hit area). */
    under?: Snippet<[string]>;
    over?: Snippet<[string]>;
    /**
     * Which part to draw (PROMPTS.md, prompt 96): the rivers' lines lie under the terrain symbols, so both are seen in
     * a hex that has both, and everything else (cataracts, names, ports) over them. All of it when not said.
     */
    part?: 'rivers' | 'marks' | 'all';
    /**
     * Each numbered river's count toward its drainage number (drainage.ts; PROMPTS.md, prompt 98). Given, a mouse
     * resting on a river's name or number brings up the two figures, for checking the rule's arithmetic.
     */
    drained?: Record<string, { need: number; have: number }> | null;
    /** Attributes for a port's group (the chooser's state, for tests and styling). */
    portAttrs?: (id: string) => Record<string, string | boolean | undefined>;
  }
  let { board, centre, radius, upright = '', rotated = false, chosen = null, under, over, portAttrs, part = 'all', drained = null }: Props = $props();
  /** The river whose name the mouse rests on, and the one a tap has pinned (a table has no hover): either shows the count. */
  let hovered = $state<string | null>(null);
  let pinned = $state<string | null>(null);
  const pin = (id: string) => (pinned = pinned === id ? null : id);
  const drainageText = (r: { id: string; name: string }) => (drained?.[r.id] ? `${r.name}: must drain ${drained[r.id].need} hexes; ${drained[r.id].have} connected so far` : null);

  const rivers = $derived(board.rivers.map((r) => ({ r, line: pointsOf(riverLine(board, r, centre, radius)) })).filter((x) => x.line));
  const mouths = $derived(board.rivers.filter((r) => !r.joins && r.path.length));
</script>

{#if part !== 'marks'}
{#each rivers as { r, line } (r.id)}
  <polyline class="river-bank" points={line} />
{/each}
{#each rivers as { r, line } (r.id)}
  <polyline data-testid="river-{r.id}" class="river" class:chosen={r.id === chosen} data-hexes={r.path.join(',')} data-mouth={seaward(board, r) ?? undefined} aria-label="River {r.name}" points={line} />
{/each}
{/if}
{#if part !== 'rivers'}
{#each board.rivers as r (r.id)}
  {#each r.cataracts as id (id)}
    {@const c = centre(id)}
    {@const h = cataractHatch(board, r, id, centre)}
    {@const x1 = c.x - h.x * HATCH * radius}
    {@const y1 = c.y - h.y * HATCH * radius}
    {@const x2 = c.x + h.x * HATCH * radius}
    {@const y2 = c.y + h.y * HATCH * radius}
    <g data-testid="cataract-{id}" class="cataract" aria-label="Cataract on the {r.name}" data-across="{h.x.toFixed(2)},{h.y.toFixed(2)}">
      <line class="hatch-bank" {x1} {y1} {x2} {y2} />
      <line class="hatch" {x1} {y1} {x2} {y2} />
    </g>
  {/each}
{/each}
{#each mouths as r (r.id)}
  {@const m = centre(r.path[0])}
  {@const p = mouthLabelAt(board, r, centre, radius)}
  {@const side = nameSide(r, m, p, radius, rotated)}
  {#if r.drainage !== undefined}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (a diagnostic aid for the mouse or a finger, prompt 98; not a control of the game) -->
    <text data-testid="drainage-{r.id}" class="drainage" class:hoverable={Boolean(drained?.[r.id])} role="note" onpointerenter={() => (hovered = r.id)} onpointerleave={() => (hovered = null)} onclick={() => pin(r.id)} aria-label={drainageText(r) ?? `${r.name} drains at least ${r.drainage} hexes`} transform="translate({p.x} {p.y}) {upright}" font-size={radius * 0.8}>{r.drainage}</text>
  {/if}
  <!-- The river's name beside its mouth, upright for a reader at the south edge. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (a diagnostic aid for the mouse or a finger, prompt 98; not a control of the game) -->
  <text data-testid="label-river-{r.id}" class="river-name" class:hoverable={Boolean(drained?.[r.id])} role="note" onpointerenter={() => (hovered = r.id)} onpointerleave={() => (hovered = null)} onclick={() => pin(r.id)} aria-label={drainageText(r) ?? `Mouth of the ${r.name}`} transform="translate({p.x} {p.y}) {upright}" x={side.x} text-anchor={side.anchor} font-size={radius * 0.55}>{r.name}</text>
{/each}
{#each Object.entries(board.ports) as [id, p] (id)}
  {@const c = centre(p.hex)}
  {@const a = portAnchor(board, p.hex as HexId)}
  {@const l = portLabel(board, id, p.hex as HexId, rotated)}
  <g data-testid="port-{id}" class="port" aria-label="Port of entry: {p.name}" {...portAttrs?.(id)} transform="translate({c.x} {c.y})">
    {@render under?.(id)}
    <rect class="mark" data-testid="mark-port-{id}" data-at={a.at} x={(a.dx - MARK) * radius} y={(a.dy - MARK) * radius} width={2 * MARK * radius} height={2 * MARK * radius} />
    <g transform={upright}>
      <text class="label" data-testid="label-port-{id}" data-dir={l.dir} x={radius * l.x} y={radius * l.y} text-anchor={l.anchor} dominant-baseline="central" font-size={radius * 0.62}>{p.name}</text>
      {@render over?.(id)}
    </g>
  </g>
{/each}
  {#each mouths as r (r.id)}
    {@const words = hovered === r.id || pinned === r.id ? drainageText(r) : null}
    {#if words}
      <!-- The drainage count, while the mouse rests on the river's name (prompt 98): over everything else drawn here. -->
      {@const p = mouthLabelAt(board, r, centre, radius)}
      {@const w = words.length * radius * 0.34 + radius}
      <g class="drainage-popup" data-testid="drainage-popup-{r.id}" data-need={drained![r.id].need} data-have={drained![r.id].have} transform="translate({p.x} {p.y}) {upright} translate(0 {-radius * 1.5})">
        <rect x={-w / 2} y={-radius * 0.6} width={w} height={radius * 1.2} rx={radius * 0.25} />
        <text font-size={radius * 0.6}>{words}</text>
      </g>
    {/if}
  {/each}
{/if}

<style>
  /* With the counts given, a river's name and number take the mouse (nothing else here does). */
  .hoverable {
    pointer-events: auto !important;
    cursor: help;
  }
  .drainage-popup {
    pointer-events: none;
  }
  .drainage-popup rect {
    fill: #1c2a2e;
    stroke: #efe6cc;
    stroke-width: calc(var(--r, 10px) * 0.08);
  }
  .drainage-popup text {
    fill: #efe6cc;
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
  }

  /* Nothing drawn here takes a tap: a tap on a river hex must reach the control beneath, and the table's port chooser re-enables its own hit area. */
  .river-bank,
  .river,
  .cataract,
  .drainage,
  .river-name,
  .port {
    pointer-events: none;
  }
  .river-bank {
    fill: none;
    stroke: #efe6cc;
    stroke-width: calc(var(--r) * 0.34);
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .river {
    fill: none;
    stroke: #2d72c9;
    stroke-width: calc(var(--r) * 0.16);
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .river.chosen {
    stroke: #8fc4ff;
    stroke-width: calc(var(--r) * 0.26);
  }
  .hatch-bank {
    stroke: #efe6cc;
    stroke-width: calc(var(--r) * 0.22);
    stroke-linecap: round;
  }
  .hatch {
    stroke: #2d72c9;
    stroke-width: calc(var(--r) * 0.1);
    stroke-linecap: round;
  }
  .drainage {
    fill: #1c2a2e;
    text-anchor: middle;
    dominant-baseline: central;
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-weight: 700;
    paint-order: stroke;
    stroke: #efe6cc;
    stroke-width: 3px;
    stroke-linejoin: round;
  }
  .river-name {
    fill: #2d72c9;
    dominant-baseline: central;
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-weight: 700;
    font-style: italic;
    paint-order: stroke;
    stroke: #efe6cc;
    stroke-width: 3px;
    stroke-linejoin: round;
  }
  .mark {
    fill: #6b3a2c;
    stroke: #efe6cc;
    stroke-width: 1;
  }
  .label {
    fill: #1c2a2e;
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-weight: 600;
    paint-order: stroke;
    stroke: #efe6cc;
    stroke-width: 3px;
    stroke-linejoin: round;
  }
</style>
