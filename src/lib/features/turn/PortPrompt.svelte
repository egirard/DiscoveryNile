<script lang="ts">
  // The prompt in port (PROMPTS.md, prompt 109): an expedition standing at a port of entry with no hex to step into
  // (turned back by the swamp beside Zanzibar, or its movement spent) is asked at its player's edge what a port is
  // for: "In port:" and two icons, the ship that dismisses the expedition and sails home to Europe (rules §12), and
  // the hourglass that remains, ending the turn. It stands where the prompt to move would.
  interface Props {
    seat: string;
    /** The port's name, for the controls' labels. */
    port: string;
    onsail: () => void;
    onremain: () => void;
  }
  let { seat, port, onsail, onremain }: Props = $props();
</script>

<p class="port" data-testid="port-prompt-{seat}" data-port={port} role="group" aria-label="In port at {port}: sail to Europe, or remain">
  <span data-testid="port-prompt-text-{seat}">In port:</span>
  <button type="button" class="round" data-testid="port-sail-{seat}" aria-label="Dismiss the expedition and sail home to Europe" onclick={onsail}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17h18l-2 4H5z" /><path d="M12 3v14" /><path d="M12 3c-4 2-6 5-6 9h6" /><path d="M12 6c3 1 5 3 5 6h-5" /></svg>
  </button>
  <button type="button" class="round" data-testid="port-remain-{seat}" aria-label="Remain in {port}: end the turn" onclick={onremain}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12" /><path d="M6 21h12" /><path d="M7.5 3c0 5 4.5 6.5 4.5 9s-4.5 4-4.5 9" /><path d="M16.5 3c0 5-4.5 6.5-4.5 9s4.5 4 4.5 9" /><path d="M9.5 18.5h5" /></svg>
  </button>
</p>

<style>
  .port {
    margin: 0;
    display: flex;
    align-items: center;
    gap: var(--gap);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-size: calc(var(--target) * 0.3);
    font-weight: 700;
    white-space: nowrap;
  }
  .round {
    width: var(--target);
    height: var(--target);
    padding: 0;
    border: 3px solid var(--ink);
    border-radius: 50%;
    background: var(--accent);
    color: var(--ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .round svg {
    width: 60%;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
