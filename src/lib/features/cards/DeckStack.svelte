<script lang="ts">
  // The draw pile on the shared board (PROMPTS.md, prompt 95): a deck of cards lying face down, the size of a card
  // in the hand, its back the one in static/DisasterCard.webp. Nothing in the game turns on how many cards are left,
  // so no number is shown: the pile is as thick as the deck is deep, a card edge showing for every few cards, and an
  // empty outline when the last card has gone. The discards are not shown at all; they go back under the deck.
  import CardBack from './CardBack.svelte';

  interface Props {
    /** Cards left to draw. */
    count: number;
  }
  let { count }: Props = $props();
  /** Card edges showing under the top card: one for every five cards, twelve at most. */
  const edges = $derived(Math.min(12, Math.ceil(count / 5)));
</script>

<div class="deck" data-testid="deck" data-count={count} data-edges={edges} aria-label={count ? 'The deck of cards' : 'The deck is empty'}>
  {#if count === 0}
    <span class="empty"></span>
  {:else}
    {#each Array(edges) as _, i (i)}
      <span class="edge" style="--i:{edges - i}"></span>
    {/each}
    <span class="top" data-testid="deck-top"><CardBack /></span>
  {/if}
</div>

<style>
  .deck {
    position: relative;
    width: var(--card-w, calc(var(--target) * 3));
    aspect-ratio: 801 / 541;
  }
  .edge,
  .top,
  .empty {
    position: absolute;
    inset: 0;
    border-radius: 5%/7.5%;
    box-sizing: border-box;
  }
  /* Each card under the top one shows a sliver of its edge down and to the right: the pile's thickness. */
  .edge {
    translate: calc(var(--i) * 1.5px) calc(var(--i) * 1.5px);
    background: #d9c79a;
    border: 1px solid #4a3c22;
  }
  .empty {
    border: 2px dashed color-mix(in srgb, var(--paper) 50%, transparent);
  }
</style>
