<script lang="ts">
  // The draw pile on the shared board (PROMPTS.md, prompts 95 and 100): a deck of cards lying face down, the size of
  // a card in the hand, its back the one in static/DisasterCard.webp. It lies turned a quarter turn, its long side
  // along the board's edge, so the whole back is in view beside the board. Nothing in the game turns on how many
  // cards are left, so no number is shown: the pile is as thick as the deck is deep, a card edge showing for every
  // few cards, and an empty outline when the last card has gone. The discards are not shown at all.
  import CardBack from './CardBack.svelte';

  interface Props {
    /** Cards left to draw. */
    count: number;
  }
  let { count }: Props = $props();
  /** Card edges showing under the top card: one for every five cards, twelve at most. */
  const edges = $derived(Math.min(12, Math.ceil(count / 5)));
</script>

<div class="deck" data-testid="deck" data-count={count} data-edges={edges} data-turn="90" aria-label={count ? 'The deck of cards' : 'The deck is empty'}>
  {#if count === 0}
    <span class="empty"></span>
  {:else}
    {#each Array(edges) as _, i (i)}
      <span class="edge" style="--i:{edges - i}"></span>
    {/each}
    <span class="top" data-testid="deck-top"><span class="turned"><CardBack /></span></span>
  {/if}
</div>

<style>
  /* A card is --card-w long and lies on its end here: the box is as wide as the card is high. */
  .deck {
    position: relative;
    width: calc(var(--card-w, calc(var(--target) * 3)) * 565 / 825);
    aspect-ratio: 565 / 825;
  }
  .edge,
  .top,
  .empty {
    position: absolute;
    inset: 0;
    border-radius: 6%/4%;
    box-sizing: border-box;
  }
  /* The card itself, drawn the long way and turned a quarter turn about the box's middle. */
  .turned {
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(100% * 825 / 565);
    translate: -50% -50%;
    rotate: 90deg;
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
