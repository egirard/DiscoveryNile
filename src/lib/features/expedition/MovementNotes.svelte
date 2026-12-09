<script lang="ts">
  // How the expedition on a chart could move (rules §7.1), as the outfitting screen shows it and, since
  // prompt 34, the camp panel too: the people, the load against what is carried overland, and a pill per
  // mode (foot, canoe with its hexes a turn and a cataract mark for portage, mounted) ticked or crossed.
  import Icon from '$lib/ui/Icon.svelte';
  import { movementOptions } from './outfit';
  import type { Chart } from './prices';
  import type { Sickness } from '$lib/game/state';

  interface Props {
    chart: Chart;
    seat: string;
    /** The ids' prefix: `chart-capacity-{seat}` on the outfitting screen, `camp-capacity-{seat}` at the camp. */
    testid?: string;
    /** The mount sold at this port (outfitting): the mounted pill shows even before one is bought. */
    mount?: 'horses' | 'camels' | null;
    /** The sick of the expedition (the camp, prompt 76): the carrying is counted without them and they are carried. */
    sick?: Sickness;
    /** The water rations that would be carried (outfitting, where none is drawn yet); the chart's own when not given. */
    water?: number;
    /** The id of the water count: `camp-water-{seat}` at the camp. */
    waterTestid?: string;
  }
  let { chart, seat, testid = 'chart-capacity', mount = null, sick, water, waterTestid = 'chart-water' }: Props = $props();
  const moves = $derived(movementOptions(chart, sick));
  // Water is not cargo like the rest (prompt 120): it fills the room the goods leave, four units a ration, and is
  // told apart from them, "170/180 +2" and the water's mark.
  const carried = $derived(water ?? chart.water);
  const goods = $derived(moves.load - 4 * chart.water);
  const sickNote = $derived(moves.halted ? `${moves.sickMen} sick: they cannot all be carried (an animal, two well bearers or a canoe seat each), so the expedition cannot move` : `${moves.sickMen} sick, carried: twenty units each overland, and a sick bearer carries nothing`);
  const overlandLabel = $derived(
    moves.halted
      ? 'Cannot move: the sick cannot all be carried'
      : moves.overlandCarry === null
      ? `Cannot move overland: the bearers cannot even carry the canoes (eight each)`
      : moves.overland
        ? moves.explorerLoad > 0
          ? `Can move overland: ${moves.load} units to carry, bearers and animals carry ${moves.overlandCarry}, the explorer ${moves.explorerLoad} himself; an askari deserts each turn he carries`
          : `Can move overland: ${moves.load} units to carry, bearers and animals carry ${moves.overlandCarry}`
        : `Cannot move overland: ${moves.load} units to carry, bearers and animals carry only ${moves.overlandCarry}, the explorer ten more`
  );
  const canoeLabel = $derived(
    chart.canoes === 0
      ? 'No canoes'
      : moves.canoeSeats
        ? `By canoe ${moves.canoeHexes} ${moves.canoeHexes === 1 ? 'hex' : 'hexes'} a turn on the water (${Math.floor(chart.bearers / chart.canoes)} paddlers a canoe)${moves.portage ? '; eight bearers can carry the canoes past a cataract' : '; fewer than eight bearers cannot pass a cataract'}`
        : `The canoes seat ${12 * chart.canoes}, not ${moves.people}: they cannot carry everyone`
  );
  const mountedLabel = $derived(
    moves.mountedCarry === null
      ? chart.canoes > 0
        ? 'Cannot ride: the canoes must be carried on foot'
        : `Cannot ride: ${chart.horses + chart.camels} mounts for ${moves.people} people`
      : moves.mounted
        ? `Can ride: every rider's mount carries 5, the spare mounts the bearers lead carry 20 each, ${moves.mountedCarry} in all for ${moves.load} units`
        : `Cannot ride: the mounts carry ${moves.mountedCarry} (5 each ridden, 20 each led), not ${moves.load} units`
  );
</script>

<div
  class="moves"
  data-testid="{testid}-{seat}"
  data-people={moves.people}
  data-load={moves.load}
  data-carry={moves.overlandCarry ?? 'none'}
  data-overland={moves.overland}
  data-explorer-load={moves.explorerLoad}
  data-canoe-hexes={moves.canoeHexes}
  data-canoe-seats={12 * chart.canoes}
  data-portage={moves.portage}
  data-mounted={moves.mounted}
  data-mount={mount ?? 'none'}
  data-sick={moves.sickMen}
  data-halted={moves.halted}
>
  <span class="stat" aria-label="{moves.people} {moves.people === 1 ? 'person' : 'people'}"><Icon name="people" size="1.1em" /> {moves.people}</span>
  <span class="stat" data-testid="{testid}-goods-{seat}" data-goods={goods} aria-label="{goods} units of goods to carry; {moves.overlandCarry ?? 0} carried overland"><Icon name="food" size="1.1em" /> {goods}/{moves.overlandCarry ?? 0}</span>
  <span class="stat water" data-testid="{waterTestid}-{seat}" data-count={carried} aria-label="{carried} water {carried === 1 ? 'ration' : 'rations'} beside the goods: as much as can be carried, four units each">+{carried} <Icon name="water" size="1.1em" /></span>
  {#if moves.explorerLoad > 0}
    <span class="stat own" data-testid="{testid}-explorer-{seat}" data-load={moves.explorerLoad} aria-label="The explorer carries {moves.explorerLoad} himself: an askari deserts each turn he does"><Icon name="explorer" size="1.1em" /> {moves.explorerLoad}</span>
  {/if}
  {#if moves.sickMen > 0}
    <span class="stat sick" class:halted={moves.halted} data-testid="{testid}-sick-{seat}" data-count={moves.sickMen} aria-label={sickNote}><Icon name="medicine" size="1.1em" /> {moves.sickMen}{moves.halted ? ' ✗' : ''}</span>
  {/if}
  <span class="mode" data-testid="mode-foot-{seat}" data-ok={moves.overland} aria-label={overlandLabel}><Icon name="foot" size="1.1em" /><span class="mark">{moves.overland ? '✓' : '✗'}</span></span>
  <span class="mode" data-testid="mode-canoe-{seat}" data-ok={moves.canoeSeats} aria-label={canoeLabel}>
    <Icon name="canoes" size="1.1em" />{#if chart.canoes > 0}<span class="hexes">{moves.canoeHexes}</span>{/if}{#if chart.canoes > 0 && moves.portage}<Icon name="cataract" size="0.9em" />{/if}<span class="mark">{moves.canoeSeats ? '✓' : '✗'}</span>
  </span>
  {#if mount || chart.horses + chart.camels > 0}
    <span class="mode" data-testid="mode-mounted-{seat}" data-ok={moves.mounted} aria-label={mountedLabel}><Icon name={mount ?? (chart.camels > 0 ? 'camels' : 'horses')} size="1.1em" /><span class="mark">{moves.mounted ? '✓' : '✗'}</span></span>
  {/if}
</div>

<style>
  .moves {
    display: flex;
    align-items: center;
    gap: var(--gap);
    font-size: 0.8em;
  }
  .stat,
  .mode {
    display: inline-flex;
    align-items: center;
    gap: 0.3em;
  }
  /* The water belongs to the load before it. */
  .stat.water {
    margin-left: calc(var(--gap) * -0.5);
  }
  .mode {
    padding: 0.15em 0.45em;
    border-radius: 999px;
    border: 1.5px solid var(--ink);
  }
  .mode[data-ok='true'] {
    background: var(--accent);
  }
  .mode[data-ok='false'] {
    opacity: 0.55;
  }
  .sick.halted {
    font-weight: 700;
  }
  .hexes {
    font-weight: 700;
  }
  .mark {
    font-weight: 700;
  }
</style>
