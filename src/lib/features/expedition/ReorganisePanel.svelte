<script lang="ts">
  // The camp panel (rules §5; PROMPTS.md, prompts 23, 34 and 38): reorganise the expedition on any turn: cache goods
  // here, dismiss men, turn animals loose or eat them; pour out water in a dry desert hex (it is carried of itself wherever there is water, prompt 60, and
  // the water that went for want of room is told, so caching other goods can keep it, prompt 61); see how the expedition as
  // it now stands could move, as the outfitting screen shows it; and the caches on this hex with what each holds.
  // Nothing is done at a tap (prompts 125 and 126): everything the camp can do has its count between a − and a +,
  // the expedition's counts and how it could move are shown as they would be, and the tick below does it all at
  // once; the close control leaves the camp with nothing done. The cache made this turn stays open to the same
  // controls, which take goods back out of it; an earlier cache is listed below, to be dug up with a die first.
  import Icon from '$lib/ui/Icon.svelte';
  import MovementNotes from './MovementNotes.svelte';
  import { ITEMS, type Chart, type Item } from './prices';
  import { NO_SICKNESS, type Cache, type Sickness } from '$lib/game/state';

  /** A thing the camp does: goods into the cache (negative: back out of it), men dismissed, animals loosed or eaten, water poured out. */
  export type CampKind = 'cache' | 'dismiss' | 'dismiss-sick' | 'release' | 'eat' | 'pour';
  export interface CampChange { kind: CampKind; item: Item | 'water'; count: number }
  interface Props {
    seat: string;
    chart: Chart;
    /** The sick of the expedition (prompt 76): told beside the men, left out of the well who are dismissed, counted in how it could move. */
    sick?: Sickness;
    /** The caches on this hex the explorer may use: its own, and anyone's once the hex is published (RQ-3). */
    caches: Cache[];
    /** The round in play: a cache made this round is open, an earlier one is dug up first. */
    round: number;
    /** Water is free here (anywhere but a dry desert hex). */
    waterHere: boolean;
    /** Water poured away for want of room and not drawn again (prompt 61): what caching other goods would bring back. */
    waterShed?: number;
    waterStep?: number;
    /** The camp as set is confirmed: its changes in the order the player set them, and the cache made this round, if any, that goods come back out of. */
    onconfirm: (changes: CampChange[], cacheId: number | null) => void;
    onrecover: (cacheId: number) => void;
    onclose: () => void;
  }
  let { seat, chart, sick = NO_SICKNESS, caches, round, waterHere, waterShed = 0, waterStep = 10, onconfirm, onrecover, onclose }: Props = $props();
  let step = $state(1);
  const MEN: Item[] = ['guides', 'bearers', 'askaris'];
  const ANIMALS: Item[] = ['camels', 'horses'];
  /** The sick among a type of man, and the well: one count dismisses the well, another the sick. */
  const ill = (item: Item) => (item === 'guides' || item === 'bearers' || item === 'askaris' ? Math.min(sick[item], chart[item]) : 0);
  const well = (item: Item) => chart[item] - ill(item);
  const held = (c: Cache) => (Object.entries(c.contents) as [Item, number][]).filter(([, v]) => v > 0);
  const listed = (c: Cache) => held(c).map(([k, v]) => `${v} ${k}`).join(', ');
  /** The explorer's own cache made this turn, open to take from (prompt 38). */
  const open = $derived(caches.find((c) => c.round === round && c.seat === seat && held(c).length > 0) ?? null);
  const cached = (item: Item) => open?.contents[item] ?? 0;
  const cacheable = (item: Item) => !MEN.includes(item) && !ANIMALS.includes(item);

  /** What is set and not yet done, by `kind:item`, in the order the player set it. */
  let draft = $state<Record<string, number>>({});
  const raw = (kind: CampKind, item: Item | 'water') => draft[`${kind}:${item}`] ?? 0;
  /** The least and the most a count may be set to, the other counts of its row as they stand. */
  function bounds(kind: CampKind, item: Item | 'water'): [number, number] {
    if (kind === 'pour') return [0, chart.water];
    const it = item as Item;
    if (kind === 'cache') return [-cached(it), chart[it]];
    if (kind === 'dismiss') return [0, well(it)];
    if (kind === 'dismiss-sick') return [0, ill(it)];
    return [0, chart[it] - raw(kind === 'eat' ? 'release' : 'eat', it)];
  }
  const set = (kind: CampKind, item: Item | 'water') => { const [lo, hi] = bounds(kind, item); return Math.max(lo, Math.min(hi, raw(kind, item))); };
  function change(kind: CampKind, item: Item | 'water', by: number) {
    const [lo, hi] = bounds(kind, item);
    draft = { ...draft, [`${kind}:${item}`]: Math.max(lo, Math.min(hi, set(kind, item) + by)) };
  }
  const changes = $derived(Object.keys(draft).map((key) => { const [kind, item] = key.split(':') as [CampKind, Item | 'water']; return { kind, item, count: set(kind, item) }; }).filter((c) => c.count !== 0));
  /** The expedition as it would stand with the camp confirmed as set (the water is settled again only then). */
  const after = $derived.by(() => {
    const c = { ...chart };
    for (const i of ITEMS) c[i] -= cacheable(i) ? set('cache', i) : MEN.includes(i) ? set('dismiss', i) + set('dismiss-sick', i) : set('release', i) + set('eat', i);
    c.food += 10 * ANIMALS.reduce((sum, i) => sum + set('eat', i), 0);
    c.water -= set('pour', 'water');
    return c as Chart;
  });
  const illAfter = (item: Item) => ill(item) - set('dismiss-sick', item);
  const sickAfter = $derived({ ...sick, guides: illAfter('guides'), bearers: illAfter('bearers'), askaris: illAfter('askaris') } as Sickness);
  function confirm() {
    const made = changes;
    draft = {};
    onconfirm(made, open?.id ?? null);
  }
  interface Line { kind: CampKind; label: string; shown: number }
  /** The counts a row offers: the cache's for goods, the dismissed for men (the sick apart), loosed and eaten for animals. */
  function lines(item: Item): Line[] {
    if (cacheable(item)) return [{ kind: 'cache', label: open ? 'cached' : 'cache', shown: cached(item) + set('cache', item) }];
    if (MEN.includes(item)) return [...(well(item) > 0 ? [{ kind: 'dismiss' as const, label: ill(item) > 0 ? 'dismiss well' : 'dismiss', shown: set('dismiss', item) }] : []), ...(ill(item) > 0 ? [{ kind: 'dismiss-sick' as const, label: 'dismiss sick', shown: set('dismiss-sick', item) }] : [])];
    return [{ kind: 'release', label: 'loose', shown: set('release', item) }, { kind: 'eat', label: 'eat', shown: set('eat', item) }];
  }
  const WORDS: Record<CampKind, string> = { cache: 'in the cache', dismiss: 'dismissed', 'dismiss-sick': 'sick dismissed', release: 'turned loose', eat: 'eaten, ten rations each', pour: 'water rations poured out' };
  const told = (c: CampChange) => (c.kind === 'cache' ? `${c.count > 0 ? 'cache' : 'take back'} ${Math.abs(c.count)} ${c.item}` : c.kind === 'pour' ? `pour out ${c.count} water` : `${c.kind === 'release' ? 'loose' : c.kind === 'eat' ? 'eat' : c.kind === 'dismiss-sick' ? 'dismiss sick' : 'dismiss'} ${c.count} ${c.item}`);
  /** The rows: every item the expedition has, and every item cached this turn, even when none is left in the expedition. */
  const rows = $derived(ITEMS.filter((i) => chart[i] > 0 || cached(i) > 0));
  /** The caches listed below the goods: earlier ones to dig up, and others' (the open one stands in the rows). */
  const listedCaches = $derived(caches.filter((c) => c !== open));
</script>

{#snippet stepper(kind: CampKind, item: Item | 'water', label: string, shown: number, by: number)}
  <!-- A count of the camp's, less to its left and more to its right; nothing is done until the tick. -->
  <span class="stepper" class:changed={set(kind, item) !== 0}>
    <button class="less" data-testid="{kind}-less-{item}-{seat}" aria-label="{by} fewer {item} {WORDS[kind]}" disabled={set(kind, item) <= bounds(kind, item)[0]} onclick={() => change(kind, item, -by)}>−</button>
    <span class="count" data-testid={kind === 'cache' ? `cache-item-${item}-${seat}` : `${kind}-count-${item}-${seat}`} data-count={shown} data-cached={kind === 'cache' ? cached(item as Item) : undefined} aria-label="{shown} {item} {WORDS[kind]}"><small>{label}</small>{shown}</span>
    <button class="more" data-testid="{kind}-more-{item}-{seat}" aria-label="{by} more {item} {WORDS[kind]}" disabled={set(kind, item) >= bounds(kind, item)[1]} onclick={() => change(kind, item, by)}>+</button>
  </span>
{/snippet}

<div class="panel" data-testid="reorganise-panel-{seat}" role="group" aria-label="The camp: reorganise the expedition, use the caches here">
  <div class="head">
    <strong>Camp</strong>
    <button class="step" data-testid="reorganise-step-{seat}" aria-label="{step} at a time; tap to switch" aria-pressed={step === 10} onclick={() => (step = step === 1 ? 10 : 1)}>×{step}</button>
    <button class="close" data-testid="reorganise-close-{seat}" aria-label={changes.length ? 'Close: nothing set here is done' : 'Close'} onclick={onclose}>×</button>
  </div>
  <MovementNotes chart={after} {seat} sick={sickAfter} testid="camp-capacity" waterTestid="camp-water" />
  {#if open}
    <span class="heads" data-testid="cache-row-{open.id}-{seat}" data-open="true" data-owner={open.seat} aria-label="Cached here this turn: {listed(open)}"><Icon name="cache" /> cached here this turn: {listed(open)}</span>
  {/if}
  {#each rows as item (item)}
    {#each lines(item) as line, n (line.kind)}
      <div class="row" data-testid={n === 0 ? `reorganise-row-${item}-${seat}` : undefined}>
        {#if n === 0}
          <span class="icon" aria-label={item}><Icon name={item} /></span>
          <span class="have" class:none={after[item] === 0} data-testid="camp-have-{item}-{seat}" data-count={after[item]}>{after[item]}{#if illAfter(item) > 0}<small class="ill" data-testid="camp-sick-{item}-{seat}" data-count={illAfter(item)} aria-label="{illAfter(item)} of them sick">{illAfter(item)} sick</small>{/if}</span>
        {/if}
        {@render stepper(line.kind, item, line.label, line.shown, step)}
      </div>
    {:else}
      <div class="row" data-testid="reorganise-row-{item}-{seat}">
        <span class="icon" aria-label={item}><Icon name={item} /></span>
        <span class="have none" data-count="0">0</span>
        <span class="note span2">none left</span>
      </div>
    {/each}
  {/each}
  <!-- Water is not a row of cargo (prompt 120): its count stands with the load above. A line of its own only when
       there is something to say or do: water poured away for want of room, or water to pour out in a dry desert. -->
  {#if !waterHere || waterShed > 0}
    <div class="row water" data-testid="reorganise-row-water-{seat}" data-available={waterHere}>
      <span class="icon" aria-label="water"><Icon name="water" /></span>
      {#if waterHere}
        <!-- Water went for want of room (prompt 61): what was brought, and what to cache or dismiss to carry it all again. -->
        <span class="note" data-testid="water-shed-{seat}" data-shed={waterShed} data-brought={chart.water + waterShed}>{waterShed} of {chart.water + waterShed} poured away for want of room: cache {4 * waterShed} units of goods and it is drawn again</span>
      {:else}
        <span class="note" data-testid="no-water-{seat}">no water here</span>
        {#if chart.water > 0}
          <span class="water-controls" data-testid="water-controls-{seat}">{@render stepper('pour', 'water', 'pour out', set('pour', 'water'), waterStep)}</span>
        {/if}
      {/if}
    </div>
  {/if}
  <div class="row confirm">
    <span class="note" data-testid="camp-pending-{seat}" data-changes={changes.length}>{changes.length ? 'not done yet: the tick confirms, × leaves it' : 'set the counts with − and +, then confirm'}</span>
    <button class="tick" data-testid="camp-confirm-{seat}" data-icon="check" aria-label={changes.length ? `Confirm: ${changes.map(told).join(', ')}` : 'Nothing set to confirm'} disabled={changes.length === 0} onclick={confirm}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
    </button>
  </div>
  {#each listedCaches as c (c.id)}
    <div class="row cache" data-testid="cache-row-{c.id}-{seat}" data-open={c.round === round} data-owner={c.seat}>
      <span class="icon" aria-label="Cache {c.id}"><Icon name="cache" /></span>
      <span class="contents" data-testid="cache-contents-{c.id}-{seat}">{c.seat === seat ? '' : `${c.seat}'s: `}{listed(c) || 'empty'}</span>
      {#if c.round < round}
        <button data-testid="recover-cache-{c.id}-{seat}" aria-label="Dig up cache {c.id}: a 1 or 2 and it has gone" onclick={() => onrecover(c.id)}>dig up</button>
      {:else}
        <span class="note">this turn's</span>
      {/if}
    </div>
  {/each}
</div>

<style>
  .panel {
    display: grid;
    gap: calc(var(--gap) * 0.35);
    width: calc(var(--target) * 7.5);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    color: var(--ink);
  }
  .head {
    display: flex;
    align-items: center;
    gap: calc(var(--gap) * 0.5);
    font-size: calc(var(--target) * 0.36);
  }
  .head strong {
    flex: 1;
  }
  .row {
    display: grid;
    grid-template-columns: var(--target) calc(var(--target) * 0.8) 1fr 1fr;
    align-items: center;
    gap: calc(var(--gap) * 0.4);
  }
  .row.cache {
    grid-template-columns: var(--target) 1fr auto;
  }
  .row.water {
    grid-template-columns: var(--target) 1fr auto;
  }
  .heads {
    display: flex;
    align-items: center;
    gap: calc(var(--gap) * 0.3);
    font-size: calc(var(--target) * 0.22);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.75;
  }
  .span2 {
    grid-column: span 2;
  }
  .ill {
    display: block;
    font-size: calc(var(--target) * 0.2);
    font-weight: 400;
    font-style: italic;
    white-space: nowrap;
    line-height: 1;
  }
  .have.none {
    opacity: 0.4;
  }
  .stepper {
    grid-column: 3 / 5;
    display: grid;
    grid-template-columns: var(--target) 1fr var(--target);
    align-items: center;
    gap: calc(var(--gap) * 0.4);
  }
  .stepper button {
    padding: 0;
    font-size: calc(var(--target) * 0.4);
    font-weight: 700;
  }
  .count {
    display: grid;
    line-height: 1.05;
    text-align: center;
    font-weight: 700;
    font-size: calc(var(--target) * 0.34);
    border-bottom: 2px solid transparent;
  }
  /* Set and not yet cached: the count stands marked until the tick. */
  .stepper.changed .count {
    background: var(--accent);
    border-radius: 6px;
    border-bottom-color: var(--ink);
  }
  .count small {
    font-size: calc(var(--target) * 0.2);
    font-weight: 400;
    opacity: 0.75;
  }
  .row.confirm {
    grid-template-columns: 1fr var(--target);
  }
  .tick {
    width: var(--target);
    padding: 0;
    display: grid;
    place-items: center;
    background: var(--accent);
  }
  .tick svg {
    width: 55%;
    height: 55%;
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  button:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .icon {
    display: grid;
    place-items: center;
    font-size: calc(var(--target) * 0.5);
  }
  .have {
    text-align: center;
    font-weight: 700;
    font-size: calc(var(--target) * 0.34);
  }
  .contents,
  .note {
    font-size: calc(var(--target) * 0.26);
  }
  .note {
    opacity: 0.7;
    font-style: italic;
  }
  .water-controls {
    display: grid;
    width: calc(var(--target) * 3.6);
  }
  .water-controls .stepper {
    grid-column: auto;
  }
  button {
    min-height: var(--target);
    padding: 0 calc(var(--gap) * 0.6);
    border: 2px solid var(--ink);
    border-radius: 8px;
    background: var(--paper);
    color: var(--ink);
    font-size: calc(var(--target) * 0.26);
    cursor: pointer;
  }
  .step,
  .close {
    width: var(--target);
    height: var(--target);
    padding: 0;
    border-radius: 50%;
    font-weight: 700;
    font-size: calc(var(--target) * 0.3);
  }
  .step[aria-pressed='true'] {
    background: var(--ink);
    color: var(--paper);
  }
</style>
