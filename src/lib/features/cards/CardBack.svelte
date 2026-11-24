<script lang="ts">
  // The back every card of the deck shares (PROMPTS.md, prompts 95 and 100): the card in static/DisasterCard.webp, a
  // photograph of it lying on a desk, shown without the desk. The picture is placed behind a window the card's
  // shape, so the one file is both the source and what is drawn. The window is the whole card, edge to worn edge
  // (prompt 100); only its corners are rounded off, where the desk would show.
  import { base } from '$app/paths';
</script>

<span class="back" style="background-image:url({base}/DisasterCard.webp)" aria-hidden="true"></span>

<style>
  /* The card lies at x 100–925, y 103–668 of the 1024 × 765 picture. */
  .back {
    display: block;
    width: 100%;
    aspect-ratio: 825 / 565;
    box-sizing: border-box;
    border-radius: 4%/6%;
    background-color: #5b4a2a;
    background-repeat: no-repeat;
    background-size: 124.12% auto;
    background-position: 50.25% 51.5%;
  }
</style>
