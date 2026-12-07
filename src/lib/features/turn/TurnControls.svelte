<script lang="ts">
  // The current seat's turn controls at its rail: a prompt while a panel of the seat's asks something, otherwise
  // the control that ends the turn. An early end asks for confirmation in its own place (PROMPTS.md, prompt 17;
  // docs/tabletop-ux.md: consequential actions confirm): the arrow takes a check mark and the "✕" to its left takes
  // it back. In Europe the turn is played in the seat's panel at the edge (prompt 105: the row of cards, the ship
  // and the hourglass), so the rail offers only the undo.
  import type { Phase } from '$lib/game/state';

  interface Props {
    seat: string;
    phase: Phase;
    onend: () => void;
    /** Offered while the last action of the turn can still be taken back (no dice rolled, no card drawn). */
    onundo?: (() => void) | null;
    /**
     * Nothing reasonable is left to do this turn (PROMPTS.md, prompt 46): the expedition has moved or cannot, there is
     * no passage to book or hex to publish. The control is then a plain check mark that ends the turn at a tap, without
     * the confirmation an early end asks for.
     */
    done?: boolean;
    /** The seat is in Europe (prompt 105): to sail or to wait is asked in its panel at the edge, so the rail offers neither. */
    europe?: boolean;
    /** The explorer has just set sail (prompt 106): the table ends the turn once the sailing is told, so no control ends it; the undo stays meanwhile. */
    ending?: boolean;
  }
  let { seat, phase, onend, onundo = null, done = false, europe = false, ending = false }: Props = $props();
  let confirming = $state(false);
  $effect(() => {
    if (phase !== 'act') confirming = false;
  });
</script>

{#snippet next()}
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h12" /><path d="M12 6l6 6-6 6" /><path d="M20 5v14" /></svg>
{/snippet}
{#snippet check()}
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
{/snippet}
{#snippet cross()}
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
{/snippet}

<span class="controls" data-testid="turn-controls-{seat}" data-phase={phase}>
  {#if onundo && !confirming}
    <button class="undo" data-testid="undo-{seat}" aria-label="Take back the last action" onclick={onundo}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>
    </button>
  {/if}
  {#if phase === 'disaster'}
    <span class="prompt" data-testid="disaster-prompt-{seat}" aria-label="The disaster card is drawn: read it on the panel">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M12 7v6" /><path d="M12 16v1" /></svg>
    </span>
  {:else if phase === 'discard'}
    <span class="prompt" data-testid="discard-prompt-{seat}" aria-label="Over the hand limit: tap a card to discard it">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="3" width="11" height="15" rx="2" />
        <path d="M8 21h11a2 2 0 0 0 2-2V8" />
        <path d="M13 8l-5 5M8 8l5 5" />
      </svg>
    </span>
  {:else if phase === 'natives'}
    <span class="prompt" data-testid="policy-prompt-{seat}" aria-label="Natives in the hex: choose a policy on the panel">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3" /><path d="M5 21v-3a7 7 0 0 1 14 0v3" /><path d="M12 11v4" /></svg>
    </span>
  {:else if phase === 'spoils'}
    <span class="prompt" data-testid="spoils-prompt-{seat}" aria-label="The village is found: deal with the prisoners on the panel">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V9l8-5 8 5v11" /><path d="M10 20v-6h4v6" /></svg>
    </span>
  {:else if phase === 'negotiate' || phase === 'trade'}
    <span class="prompt" data-testid="{phase}-prompt-{seat}" aria-label={phase === 'negotiate' ? 'The chief awaits gifts: negotiate on the panel' : 'Trade on the panel, then finish'}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18" /><path d="M7 8l-4 4 4 4" /><path d="M17 8l4 4-4 4" /></svg>
    </span>
  {:else if europe || ending}
    <!-- In Europe the turn is played in the seat's panel: its row of cards, the ship and the hourglass; a sailing ends the turn by itself. -->
  {:else if confirming}
    <!-- The "✕" to the left; the arrow keeps its place under the check mark. -->
    <button class="cancel" data-testid="cancel-end-turn-{seat}" aria-label="Keep playing" onclick={() => (confirming = false)}>{@render cross()}</button>
    <button class="confirm sure" data-testid="confirm-end-turn-{seat}" data-icon="next" aria-label="Confirm: end the turn" onclick={() => { confirming = false; onend(); }}>
      {@render next()}<span class="tick" aria-hidden="true">✓</span>
    </button>
  {:else if done}
    <!-- Nothing more to do: a check mark ends the turn at once (prompt 46). -->
    <button class="end done" data-testid="end-turn-{seat}" data-icon="check" aria-label="Nothing more to do: end the turn" onclick={onend}>{@render check()}</button>
  {:else}
    <button class="end" data-testid="end-turn-{seat}" data-icon="next" aria-label="End the turn" onclick={() => (confirming = true)}>{@render next()}</button>
  {/if}
</span>

<style>
  .controls {
    display: inline-flex;
    align-items: center;
    gap: var(--gap);
    margin-left: var(--gap);
  }
  button,
  .prompt {
    width: var(--target);
    height: var(--target);
    border-radius: 50%;
    border: 3px solid var(--ink);
    background: var(--paper);
    color: var(--ink);
    display: grid;
    place-items: center;
    cursor: pointer;
    position: relative;
  }
  svg {
    width: 60%;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .confirm.sure {
    background: var(--accent);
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
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-weight: 700;
    font-size: 0.8em;
    line-height: 1.1em;
    text-align: center;
  }
  .prompt {
    background: #e7b4a8;
    cursor: default;
  }
  .undo {
    background: var(--paper);
    border-style: dashed;
  }
</style>
