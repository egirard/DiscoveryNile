<script lang="ts">
  // The camp panel (rules §5; PROMPTS.md, prompts 23, 34 and 38): reorganise the expedition on any turn: cache goods
  // here, dismiss men, turn animals loose or eat them; pour out water in a dry desert hex (it is carried of itself wherever there is water, prompt 60, and
  // the water that went for want of room is told, so caching other goods can keep it, prompt 61); see how the expedition as
  // it now stands could move, as the outfitting screen shows it; and the caches on this hex with what each holds.
  // The goods to cache are set before they are cached (prompt 125): each kind of goods has its count for the cache
  // with a control to either side, less and more, and nothing is cached or taken back until the tick below is
  // tapped; until then the expedition's counts and how it could move are shown as they would be. The cache made this
  // turn stays open to the same controls; an earlier cache is listed below, to be dug up with a die first.
  import Icon from '$lib/ui/Icon.svelte';
  import MovementNotes from './MovementNotes.svelte';
  import { ITEMS, type Chart, type Item } from './prices';
  import { NO_SICKNESS, type Cache, type Sickness } from '$lib/game/state';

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
    /** `sick`: the men dismissed are sick ones. */
    onaction: (action: 'dismiss' | 'release' | 'eat', item: Item, count: number, sick?: boolean) => void;
    /** The cache as set is made: goods into it (positive) and back out of the cache made this round (negative, with its id). */
    oncache: (changes: { item: Item; count: number }[], cacheId: number | null) => void;
    onrecover: (cacheId: number) => void;
    /** Water rations taken (positive) or poured out (negative). */
    onwater: (rations: number) => void;
    onclose: () => void;
  }
  let { seat, chart, sick = NO_SICKNESS, caches, round, waterHere, waterShed = 0, waterStep = 10, onaction, oncache, onrecover, onwater, onclose }: Props = $props();
  let step = $state(1);
  const MEN: Item[] = ['guides', 'bearers', 'askaris'];
  const ANIMALS: Item[] = ['camels', 'horses'];
  const n = (item: Item) => Math.min(step, chart[item]);
  /** The sick among a type of man, and the well: a tap on dismiss sends the well away, another control the sick. */
  const ill = (item: Item) => (item === 'guides' || item === 'bearers' || item === 'askaris' ? Math.min(sick[item], chart[item]) : 0);
  const well = (item: Item) => chart[item] - ill(item);
  const held = (c: Cache) => (Object.entries(c.contents) as [Item, number][]).filter(([, v]) => v > 0);
  const listed = (c: Cache) => held(c).map(([k, v]) => `${v} ${k}`).join(', ');
  /** The explorer's own cache made this turn, open to take from (prompt 38): its goods stand in the right column. */
  const open = $derived(caches.find((c) => c.round === round && c.seat === seat && held(c).length > 0) ?? null);
  const cached = (item: Item) => open?.contents[item] ?? 0;
  /** What the cache is set to gain (or give back) beyond what it holds, not yet done. */
  let draft = $state<Partial<Record<Item, number>>>({});
  const delta = (item: Item) => Math.max(-cached(item), Math.min(chart[item], draft[item] ?? 0));
  const cacheable = (item: Item) => !MEN.includes(item) && !ANIMALS.includes(item);
  const set = (item: Item, by: number) => (draft = { ...draft, [item]: Math.max(-cached(item), Math.min(chart[item], delta(item) + by)) });
  /** In the order the player set them, which is the order the log tells them in. */
  const changes = $derived((Object.keys(draft) as Item[]).filter((i) => cacheable(i) && delta(i) !== 0).map((item) => ({ item, count: delta(item) })));
  /** The expedition as it would stand with the cache made as set. */
  const after = $derived({ ...chart, ...Object.fromEntries(ITEMS.filter(cacheable).map((i) => [i, chart[i] - delta(i)])) } as Chart);
  function commit() {
    const made = changes;
    draft = {};
    oncache(made, open?.id ?? null);
  }
  /** The rows: every item the expedition has, and every item cached this turn, even when none is left in the expedition. */
  const rows = $derived(ITEMS.filter((i) => chart[i] > 0 || cached(i) > 0));
  const anyGoods = $derived(rows.some(cacheable));
  /** The caches listed below the goods: earlier ones to dig up, and others' (the open one stands in the column). */
  const listedCaches = $derived(caches.filter((c) => c !== open));
</script>

<div class="panel" data-testid="reorganise-panel-{seat}" role="group" aria-label="The camp: reorganise the expedition, use the caches here">
  <div class="head">
    <strong>Camp</strong>
    <button class="step" data-testid="reorganise-step-{seat}" aria-label="{step} at a time; tap to switch" aria-pressed={step === 10} onclick={() => (step = step === 1 ? 10 : 1)}>×{step}</button>
    <button class="close" data-testid="reorganise-close-{seat}" aria-label="Close" onclick={onclose}>×</button>
  </div>
  <MovementNotes chart={after} {seat} {sick} testid="camp-capacity" waterTestid="camp-water" />
  {#if anyGoods}
    <div class="row heads">
      <span class="col-head expedition">expedition</span>
      {#if open}
        <span class="col-head cache-head" data-testid="cache-row-{open.id}-{seat}" data-open="true" data-owner={open.seat} aria-label="Cached here this turn: {listed(open)}"><Icon name="cache" /> cached here</span>
      {:else}
        <span class="col-head cache-head"><Icon name="cache" /> to cache here</span>
      {/if}
    </div>
  {/if}
  {#each rows as item (item)}
    <div class="row" data-testid="reorganise-row-{item}-{seat}">
      <span class="icon" aria-label={item}><Icon name={item} /></span>
      {#if cacheable(item)}
        <span class="have" class:none={after[item] === 0} data-testid="camp-have-{item}-{seat}" data-count={after[item]}>{after[item]}</span>
        <!-- The cache's count of the goods, less to its left and more to its right; nothing is done until the tick. -->
        <span class="stepper" class:changed={delta(item) !== 0}>
          <button class="less" data-testid="cache-less-{item}-{seat}" aria-label="{Math.min(step, cached(item) + delta(item))} fewer {item} in the cache" disabled={cached(item) + delta(item) === 0} onclick={() => set(item, -step)}>−</button>
          <span class="cached-cell" data-testid="cache-item-{item}-{seat}" data-count={cached(item) + delta(item)} data-cached={cached(item)} aria-label="{cached(item) + delta(item)} {item} in the cache{delta(item) !== 0 ? `, ${cached(item)} now` : ''}">{cached(item) + delta(item)}</span>
          <button class="more" data-testid="cache-more-{item}-{seat}" aria-label="{Math.min(step, after[item])} more {item} in the cache" disabled={after[item] === 0} onclick={() => set(item, step)}>+</button>
        </span>
      {:else}
        <span class="have" class:none={chart[item] === 0} data-count={chart[item]}>{chart[item]}{#if ill(item) > 0}<small class="ill" data-testid="camp-sick-{item}-{seat}" data-count={ill(item)} aria-label="{ill(item)} of them sick">{ill(item)} sick</small>{/if}</span>
        {#if chart[item] === 0}
          <span class="note span2">none left</span>
        {:else if MEN.includes(item)}
          {#if well(item) > 0}
            <button data-testid="dismiss-{item}-{seat}" aria-label="Dismiss {Math.min(step, well(item))} {ill(item) > 0 ? 'well ' : ''}{item}" onclick={() => onaction('dismiss', item, Math.min(step, well(item)))}>dismiss</button>
          {:else}
            <span class="note" data-testid="all-sick-{item}-{seat}">all sick</span>
          {/if}
          {#if ill(item) > 0}
            <button data-testid="dismiss-sick-{item}-{seat}" aria-label="Dismiss {Math.min(step, ill(item))} sick {item}" onclick={() => onaction('dismiss', item, Math.min(step, ill(item)), true)}>dismiss sick</button>
          {/if}
        {:else}
          <button data-testid="release-{item}-{seat}" aria-label="Turn {n(item)} {item} loose" onclick={() => onaction('release', item, n(item))}>loose</button>
          <button data-testid="eat-{item}-{seat}" aria-label="Eat {n(item)} {item}: ten rations each" onclick={() => onaction('eat', item, n(item))}>eat</button>
        {/if}
      {/if}
    </div>
  {/each}
  {#if anyGoods}
    <div class="row commit">
      <span class="note" data-testid="cache-pending-{seat}" data-changes={changes.length}>{changes.length ? 'not cached yet: tap the tick' : open ? 'cached as shown' : 'set what to cache with − and +'}</span>
      <button class="tick" data-testid="cache-commit-{seat}" data-icon="check" aria-label={changes.length ? `Cache as set: ${changes.map((c) => `${c.count > 0 ? '' : 'take back '}${Math.abs(c.count)} ${c.item}`).join(', ')}` : 'Nothing to cache'} disabled={changes.length === 0} onclick={commit}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </button>
    </div>
  {/if}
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
          <span class="water-controls" data-testid="water-controls-{seat}">
            <button data-testid="pour-water-{seat}" aria-label="Pour out {Math.min(waterStep, chart.water)} water rations" onclick={() => onwater(-Math.min(waterStep, chart.water))}>−{Math.min(waterStep, chart.water)}</button>
          </span>
        {/if}
      {/if}
    </div>
  {/if}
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
    font-size: calc(var(--target) * 0.22);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.75;
  }
  .heads .expedition {
    grid-column: 1 / 3;
  }
  .heads .cache-head {
    grid-column: 3 / 5;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: calc(var(--gap) * 0.3);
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
  .cached-cell {
    text-align: center;
    font-weight: 700;
    font-size: calc(var(--target) * 0.34);
    border-bottom: 2px solid transparent;
  }
  /* Set and not yet cached: the count stands marked until the tick. */
  .stepper.changed .cached-cell {
    background: var(--accent);
    border-radius: 6px;
    border-bottom-color: var(--ink);
  }
  .row.commit {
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
    display: flex;
    gap: calc(var(--gap) * 0.4);
  }
  .water-controls button {
    flex: 1;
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
