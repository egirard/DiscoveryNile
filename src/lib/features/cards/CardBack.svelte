<script lang="ts">
  // The back every card of the deck shares (PROMPTS.md, prompt 95): the card in static/DisasterCard.webp, a
  // photograph of it lying on a desk, shown without the desk. The picture is placed behind a window the card's
  // shape, so the one file is both the source and what is drawn; the worn corners are rounded off.
  import { base } from '$app/paths';
</script>

<span class="back" style="background-image:url({base}/DisasterCard.webp)" aria-hidden="true"></span>

<style>
  /* The card lies at x 112–913, y 115–656 of the 1024 × 765 picture, a little inside its worn edge. */
  .back {
    display: block;
    width: 100%;
    aspect-ratio: 801 / 541;
    box-sizing: border-box;
    border-radius: 5%/7.5%;
    background-color: #5b4a2a;
    background-repeat: no-repeat;
    background-size: 127.84% auto;
    background-position: 50.22% 51.34%;
    box-shadow: inset 0 0 0 1px rgba(28, 42, 46, 0.7);
  }
</style>
