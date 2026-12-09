<script lang="ts">
  // Outfitting at a port of entry: the Expedition Organization Chart as a purchase panel.
  // The port and three ready-made outfits (the rules' sample expeditions, scaled to the budget) at the
  // top; a named row per item with price and −/+ controls; a line that says how many people there are
  // and how the expedition could move (overland, by canoe, mounted); a ×1/×5/×10 step, the running
  // budget, and a done control, the explorer with a tick, that closes the chart at one tap (rules §5, §7.1; prompt 120).
  import { BOARD, type PortId } from '$features/map/manifest';
  import Icon from '$lib/ui/Icon.svelte';
  import { ITEMS, NO_PURCHASES, PRICES, availableAt, cost, type Item, type Purchases } from './prices';
  import { ITEM_NAMES, mountSoldAt, outfitLike, type OutfitKind } from './outfit';
  import MovementNotes from './MovementNotes.svelte';
  import { waterToCarry } from '$features/rations/rations';
  import { NO_SICKNESS } from '$lib/game/state';

  interface Props {
    seat: string;
    port: PortId;
    budget: number;
    /** What was bought before, when the player has come back to the chart (prompt 120). */
    bought?: Purchases | null;
    onconfirm: (purchases: Purchases) => void;
  }
  let { seat, port, budget, bought = null, onconfirm }: Props = $props();

  // svelte-ignore state_referenced_locally
  let purchases = $state<Purchases>({ ...NO_PURCHASES, ...(bought ?? {}) });
  let step = $state<1 | 5 | 10>(1);

  const STEPS = [1, 5, 10] as const;
  const spent = $derived(cost(purchases));
  const left = $derived(budget - spent);
  const mount = $derived(mountSoldAt(port));
  const portName = $derived(BOARD.ports[port].name);
  const outfits = $derived<{ kind: OutfitKind; icon: 'foot' | 'canoes' | 'horses' | 'camels'; label: string }[]>([
    { kind: 'foot', icon: 'foot', label: 'a foot expedition' },
    { kind: 'canoe', icon: 'canoes', label: 'a canoe-borne expedition' },
    ...(mount ? [{ kind: 'mounted' as const, icon: mount, label: `an expedition mounted on ${mount}` }] : [])
  ]);

  function change(item: Item, delta: number) {
    const next = Math.max(0, purchases[item] + delta);
    if (delta > 0 && cost({ ...purchases, [item]: next }) > budget) return;
    purchases = { ...purchases, [item]: next };
  }
  const canAfford = (item: Item) => cost({ ...purchases, [item]: purchases[item] + step }) <= budget;
  function spendAll(kind: OutfitKind) {
    purchases = outfitLike(kind, budget, port);
  }
  /** The water the expedition as it stands would carry out of the port: the room its goods leave, four units a ration. */
  const water = $derived(waterToCarry({ ...purchases, water: 0, guideHomes: {} }, NO_SICKNESS));
</script>

<div class="chart" data-testid="expedition-chart-{seat}" data-port={port} role="group" aria-label="Outfit the expedition at {portName}">
  <div class="head">
    <span class="port" data-testid="outfit-port-{seat}"><Icon name="anchor" size="1.1em" /> {portName}</span>
    <span class="outfits" role="group" aria-label="Spend the whole budget on a ready-made outfit">
      {#each outfits as o (o.kind)}
        <button class="outfit" data-testid="outfit-like-{o.kind}-{seat}" aria-label="Spend the whole budget on {o.label}, as in the rules' sample" onclick={() => spendAll(o.kind)}><Icon name={o.icon} /></button>
      {/each}
    </span>
  </div>
  <div class="rows">
    {#each ITEMS as item (item)}
      {@const sold = availableAt(item, port)}
      <div class="row" class:unavailable={!sold} data-testid="row-{item}-{seat}" data-available={sold}>
        <span class="item" aria-label="{ITEM_NAMES[item]}, ${PRICES[item]} each{sold ? '' : ', not sold here'}">
          <span class="name" data-testid="name-{item}-{seat}">{ITEM_NAMES[item]}</span>
          <span class="tag"><Icon name={item} size="1.1em" /> <span class="price">${PRICES[item]}</span></span>
        </span>
        <button data-testid="sell-{item}-{seat}" aria-label="{ITEM_NAMES[item]}: fewer" disabled={!sold || purchases[item] === 0} onclick={() => change(item, -step)}>−</button>
        <span class="count" data-testid="count-{item}-{seat}">{purchases[item]}</span>
        <button data-testid="buy-{item}-{seat}" aria-label="{ITEM_NAMES[item]}: more" disabled={!sold || !canAfford(item)} onclick={() => change(item, step)}>+</button>
      </div>
    {/each}
  </div>
  <MovementNotes chart={{ ...purchases, water: 0, guideHomes: {} }} {seat} {mount} {water} />
  <div class="footer">
    <span class="steps" role="group" aria-label="How many to buy or sell at a tap">
      {#each STEPS as n (n)}
        <button class="step" data-testid="chart-step-{n}-{seat}" aria-label="Buy and sell {n} at a time" aria-pressed={step === n} onclick={() => (step = n)}>×{n}</button>
      {/each}
    </span>
    <span class="budget" data-testid="chart-budget-{seat}" data-left={left} aria-label="Budget left">${left}</span>
    <!-- Done, at one tap (prompt 120): the explorer with a tick. The chart can be come back to while the expedition is in port. -->
    <button class="confirm" data-testid="confirm-outfit-{seat}" aria-label="Done outfitting{left > 0 ? `: $${left} unspent` : ''}; you can come back to it while in port" onclick={() => onconfirm(purchases)}>
      <Icon name="explorer" /><span class="tick" aria-hidden="true">✓</span>
    </button>
  </div>
</div>

<style>
  .chart {
    display: grid;
    gap: var(--gap);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-size: calc(var(--target) * 0.36);
  }
  .head {
    display: flex;
    align-items: center;
    gap: var(--gap);
  }
  .port {
    display: inline-flex;
    align-items: center;
    gap: 0.3em;
    font-weight: 700;
    font-size: 1.1em;
    margin-right: auto;
  }
  .outfits,
  .steps {
    display: inline-flex;
    gap: calc(var(--gap) * 0.5);
  }
  .rows {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: calc(var(--gap) * 0.5) calc(var(--gap) * 2);
  }
  .row {
    display: grid;
    grid-template-columns: 4.8em var(--target) 2.2em var(--target);
    align-items: center;
    gap: calc(var(--gap) * 0.4);
  }
  .row.unavailable {
    opacity: 0.35;
  }
  .item {
    display: grid;
    line-height: 1.15;
  }
  .name {
    font-size: 0.78em;
    font-weight: 700;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 0.25em;
  }
  .price {
    opacity: 0.7;
    font-size: 0.8em;
  }
  .count {
    text-align: center;
    font-weight: 700;
  }
  button {
    width: var(--target);
    height: var(--target);
    border-radius: 50%;
    border: 2px solid var(--ink);
    background: var(--paper);
    color: var(--ink);
    font-size: 1.2em;
    cursor: pointer;
    display: grid;
    place-items: center;
  }
  button:disabled {
    opacity: 0.3;
    cursor: default;
  }
  .footer {
    display: flex;
    align-items: center;
    gap: var(--gap);
  }
  .step {
    border-radius: 999px;
    width: auto;
    min-width: var(--target);
    padding: 0 0.5em;
    font-size: 0.9em;
  }
  .step[aria-pressed='true'] {
    background: var(--accent);
  }
  .budget {
    font-weight: 700;
    padding: 0.15em 0.5em;
    border-radius: 999px;
    background: var(--ink);
    color: var(--paper);
    margin-right: auto;
  }
  .confirm {
    background: var(--accent);
    position: relative;
  }
  .tick {
    position: absolute;
    right: -0.15em;
    bottom: -0.15em;
    width: 1.1em;
    height: 1.1em;
    border-radius: 50%;
    background: var(--ink);
    color: var(--paper);
    font-size: 0.8em;
    line-height: 1.1em;
    text-align: center;
  }
</style>
