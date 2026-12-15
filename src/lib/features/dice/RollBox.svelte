<script lang="ts">
  // The box beside the hex (PROMPTS.md, prompts 108, 112 and 113): a column for each ask of the dice that concerns
  // the hex, turned to the player who throws. A single die's column lists the faces 1 to 6 and what each means; the
  // die in, its row is marked and the others stand back. A throw of several dice says how they are reckoned, and
  // once thrown shows the dice and what they came to. It stands on the side of its hex away from its player's
  // panels, kept inside the screen. Its dice are only read; a column that is a choice and no die (how to approach
  // the natives, the village found) is tapped on the choice (prompt 125).
  //
  // It is dragged aside by any part that is not a choice, to see the board beneath (prompt 129), and stays where it
  // was put while it is about the same hex; a tap that does not drag it still goes through to the board.
  //
  // Every column has one size, whatever it asks (prompt 125): the dice of a throw have their places drawn before
  // they are thrown and their result its line, so the dice coming in fill what was there and nothing moves.
  //
  // The ask now standing has the column nearest the hex, its title the plainest thing in the box (prompt 114). When
  // its dice lead to another ask, the column stays where it is for a moment with the dice and what they meant, then
  // slides to the side away from the hex, leaving its place blank; about a second later the next ask fades in there
  // and the title of the one before fades back, no longer the ask.
  import { onMount, tick, untrack } from 'svelte';
  import { dragPanel } from '$lib/tabletop/drag';
  import type { BoxColumn } from './roll-box';

  interface Rect { x: number; y: number; w: number; h: number }
  interface Props {
    hex: string;
    seat: string;
    columns: BoxColumn[];
    /** Degrees the player is turned by. */
    rotation: number;
    viewport: { w: number; h: number };
    /** Where the player's own panels stand along the screen, as a fraction of its width; the box takes the other side of its hex. A seat at the left or right edge gives 0 or 1. */
    seatAt: number;
    /** Where the box and its hex stand on the page, for the panels to stand clear of them; null when it goes. */
    onplace?: (rect: Rect | null) => void;
    /** How long the place an answered column slid out of stays blank before the next ask fades in there; 0 for no sliding at all, `hold` for a scenario to move it on (`roll-box-slide:next` on the window). */
    slide?: { ms: number; hold: boolean };
    /** A choice tapped in a choice column still open: which choice it is, and the row's number. */
    onchoose?: (choice: NonNullable<BoxColumn['choice']>, face: number) => void;
  }
  let { hex, seat, columns, rotation, viewport, seatAt, onplace, slide = { ms: 0, hold: false }, onchoose }: Props = $props();
  // The answer in its place, then slid aside with its place blank, then the next ask in: `shown`, `slid`, `settled`.
  let stage = $state<'settled' | 'shown' | 'slid'>('settled');
  let shift = $state(0);
  let gliding = $state(false);
  let box = $state<HTMLElement | null>(null);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const liveKey = $derived(columns.at(-1)?.rolled === null ? columns.at(-1)!.key : null);
  const staged = $derived(slide.ms > 0 || slide.hold);
  let lastLive: string | null | undefined;
  const after = (ms: number, then: () => void) => {
    if (timer) clearTimeout(timer);
    timer = slide.hold ? null : setTimeout(then, ms);
  };
  async function slideAside() {
    stage = 'slid';
    await tick();
    // The columns answered start where they stood and glide out by the width of the place left blank.
    const blank = box?.querySelector<HTMLElement>('.column.blank');
    if (box && blank) {
      const d = blank.offsetWidth + (parseFloat(getComputedStyle(box).columnGap) || 0);
      gliding = false;
      shift = nearLeft ? -d : d;
      await tick();
      void box.offsetWidth;
      gliding = true;
      shift = 0;
    }
    after(slide.ms, () => (stage = 'settled'));
  }
  function advance() {
    if (stage === 'shown') void slideAside();
    else if (stage === 'slid') stage = 'settled';
  }
  let wasLive: string | null = null;
  let stagedFor: string | null = null;
  $effect(() => {
    const key = liveKey;
    // The answer to the ask before reaches the box just after the next ask does: it is known by that ask's key.
    const before = columns.at(-2)?.key ?? null;
    untrack(() => {
      if (key !== lastLive) {
        wasLive = lastLive ?? null;
        lastLive = key;
        stagedFor = null;
        if (timer) clearTimeout(timer);
        shift = 0;
        stage = 'settled';
      }
      // A box only just opened shows its ask at once; so does an ask with nothing just answered beside it.
      if (!key || !staged || stagedFor === key || wasLive === null || before !== wasLive) return;
      stagedFor = key;
      stage = 'shown';
      after(slide.ms * 0.7, () => void slideAside());
    });
  });
  onMount(() => {
    addEventListener('roll-box-slide:next', advance);
    return () => {
      removeEventListener('roll-box-slide:next', advance);
      if (timer) clearTimeout(timer);
    };
  });
  // The next ask is not in the box until the answer before it has been read in its place.
  const visible = $derived(stage === 'shown' ? columns.slice(0, -1) : columns);
  let w = $state(0);
  let h = $state(0);
  let at = $state<Rect | null>(null);
  $effect(() => {
    void hex;
    void viewport.w;
    void viewport.h;
    void tick().then(() => {
      const r = document.querySelector(`[data-testid="hex-${hex}"]`)?.getBoundingClientRect();
      at = r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
    });
  });
  const place = $derived.by(() => {
    if (!at || !w || !h) return null;
    const sideways = Math.abs(rotation % 180) === 90;
    const bw = sideways ? h : w;
    const bh = sideways ? w : h;
    const cx = at.x + at.w / 2;
    const cy = at.y + at.h / 2;
    const pad = 8;
    // On the side of the hex away from the player's panels, unless the screen ends there.
    // Beyond the ring of hexes around its hex, which a direction die numbers and plays out (prompt 116).
    const beside = (side: number) => cx + side * (at!.w * 1.6 + bw / 2);
    const fits = (x: number) => x - bw / 2 >= pad && x + bw / 2 <= viewport.w - pad;
    const away = cx >= seatAt * viewport.w ? 1 : -1;
    const x = fits(beside(away)) ? beside(away) : fits(beside(-away)) ? beside(-away) : Math.min(viewport.w - bw / 2 - pad, Math.max(bw / 2 + pad, beside(away)));
    const y = Math.min(viewport.h - bh / 2 - pad, Math.max(bh / 2 + pad, cy));
    // The panels stand clear of the box and of its hex together, so the hex is never hidden as the box opens.
    const left = Math.min(x - bw / 2, at.x);
    const top = Math.min(y - bh / 2, at.y);
    // Beside its hex and not turned on its side, the box is held by the edge nearest the hex, so a column more or
    // less never moves that edge, not even for the frame before the new width is measured.
    const edge = !sideways && x === beside(x >= cx ? 1 : -1) ? x - (x >= cx ? 1 : -1) * (bw / 2) : null;
    return { x, y, edge, side: x >= cx ? 1 : -1, bw, bh, rect: { x: left, y: top, w: Math.max(x + bw / 2, at.x + at.w) - left, h: Math.max(y + bh / 2, at.y + at.h) - top } };
  });
  // Where a hand has dragged the box from its place beside the hex: forgotten when the box is about another hex. A box
  // grown by a column since is brought back within the screen. The panels keep clear of its first place all the same,
  // so none of them jumps while it is dragged.
  let dragged = $state({ x: 0, y: 0 });
  let dragging = false;
  $effect(() => {
    void hex;
    untrack(() => (dragged = { x: 0, y: 0 }));
  });
  const offset = $derived.by(() => {
    if (!place || (dragged.x === 0 && dragged.y === 0)) return { x: 0, y: 0 };
    const within = (v: number, half: number, max: number) => Math.max(half, Math.min(max - half, v));
    return { x: within(place.x + dragged.x, place.bw / 2, viewport.w) - place.x, y: within(place.y + dragged.y, place.bh / 2, viewport.h) - place.y };
  });
  function grab(e: PointerEvent) {
    dragging = false;
    dragPanel(e, box ?? undefined, () => offset, () => viewport, (to) => {
      // A finger is never quite still: a few pixels are a tap yet.
      if (!dragging && Math.hypot(to.x - offset.x, to.y - offset.y) < 6) return;
      dragging = true;
      dragged = to;
    });
  }
  /** A tap on the box that is neither a choice nor the end of a drag is meant for the board beneath it. */
  function through(e: MouseEvent) {
    if (dragging || !box || (e.target as Element).closest('button')) return;
    box.style.visibility = 'hidden';
    const beneath = document.elementFromPoint(e.clientX, e.clientY);
    box.style.visibility = '';
    beneath?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY }));
  }
  $effect(() => {
    onplace?.(place?.rect ?? null);
  });
  $effect(() => () => onplace?.(null));
  // The ask's column is the one nearest the hex, at the box's left or right as the player reads it.
  const nearLeft = $derived((place?.side ?? 1) * Math.round(Math.cos((rotation * Math.PI) / 180)) >= 0);
  /** A column answered whose ask is no longer the one in hand: all but the last, and the last once the next ask is in. */
  const past = (i: number) => visible[i].rolled !== null && (Boolean(visible[i].dim) || (i < visible.length - 1 ? visible[i + 1].rolled !== null || stage === 'settled' : false));
  const chosen = (c: BoxColumn, face: number) => c.rows !== null && c.rolled !== null && c.rolled.at(-1) === face; // two empty directions are told as one answer: the last is this die's
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div
  class="roll-box"
  class:placed={place !== null}
  data-testid="roll-box"
  data-hex={hex}
  data-seat={seat}
  data-columns={visible.length}
  data-moved={offset.x !== 0 || offset.y !== 0}
  onpointerdown={grab}
  onclick={through}
  data-stage={stage}
  data-near={nearLeft ? 'left' : 'right'}
  class:near-left={nearLeft}
  class:still={!staged}
  bind:this={box}
  role="status"
  aria-label="What the dice are rolled for in the hex"
  bind:offsetWidth={w}
  bind:offsetHeight={h}
  style="left:{(place?.edge ?? place?.x ?? 0) + offset.x}px; top:{(place?.y ?? 0) + offset.y}px; --rotation:{rotation}deg; --tx:{place && place.edge !== null ? (place.side > 0 ? '0%' : '-100%') : '-50%'}"
>
  {#each visible as c, i (c.key)}
    <div
      class="column"
      class:blank={c.rolled === null && stage === 'slid'}
      class:aside={c.rolled !== null}
      class:past={past(i)}
      class:gliding
      class:choice={Boolean(c.choice)}
      data-testid="roll-box-col-{i}"
      data-ask={c.heading}
      data-choice={Boolean(c.choice)}
      data-rolled={c.rolled?.join(',') ?? ''}
      data-live={c.rolled === null}
      data-blank={c.rolled === null && stage === 'slid'}
      data-past={past(i)}
      style={c.rolled !== null && shift ? `transform: translateX(${shift}px)` : undefined}
    >
      <p class="heading" class:past={past(i)} data-testid="roll-box-heading-{i}">{c.heading}</p>
      {#if c.group}<p class="group" data-testid="roll-box-group-{i}">{c.group}</p>{/if}
      {#if c.hint}<p class="hint" data-testid="roll-box-hint-{i}">{c.hint}</p>{/if}
      {#if c.rows}
        <ol>
          {#each c.rows as row (row.face)}
            <li class:chosen={chosen(c, row.face)} class:passed={c.rolled !== null && !chosen(c, row.face)} class:invalid={row.invalid} data-testid="roll-row-{i}-{row.face}" data-chosen={chosen(c, row.face)} data-invalid={Boolean(row.invalid)}>
              {#if c.choice && c.rolled === null && onchoose}
                <button class="pick" data-testid="roll-choice-{i}-{row.face}" onclick={() => onchoose(c.choice!, row.face)}>
                  <span class="face">{row.face}</span>
                  <span class="what">{row.text}</span>
                </button>
              {:else}
                <span class="face">{row.face}</span>
                <span class="what">{row.text}{#if row.note}{' '}<small>({row.note})</small>{/if}</span>
                {#if row.again}<span class="again" data-testid="roll-row-again-{i}-{row.face}" aria-label="then roll again">+ D6</span>{/if}
              {/if}
            </li>
          {/each}
        </ol>
      {/if}
      {#if c.rolled && !c.choice && (!c.rows || c.result === null)}
        <p class="thrown" data-testid="roll-box-dice-{i}">{#each c.rolled as v, n (n)}<span class="face">{v}</span>{/each}</p>
      {:else if !c.rolled && !c.choice && !c.rows}
        <!-- The places of the dice to come: thrown, they fill them and the column keeps its layout. -->
        <p class="thrown awaited" data-testid="roll-box-awaited-{i}" data-count={c.count} aria-hidden="true">{#each { length: c.count } as _, n (n)}<span class="face"></span>{/each}</p>
      {/if}
      {#if c.rolled && c.result && !c.rows}
        <p class="result" data-testid="roll-box-result-{i}">{c.result}</p>
      {/if}
    </div>
  {/each}
</div>

<style>
  .roll-box {
    position: absolute;
    z-index: 6;
    display: flex;
    align-items: stretch;
    gap: var(--gap);
    padding: calc(var(--gap) * 0.7);
    border: 3px solid var(--ink);
    border-radius: 10px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: 0 6px 18px rgb(0 0 0 / 0.45);
    font-family: 'Nile Sans', 'DejaVu Sans', sans-serif;
    font-size: calc(var(--target) * 0.27);
    touch-action: none;
    user-select: none;
    transform: translate(var(--tx, -50%), -50%) rotate(var(--rotation));
    visibility: hidden;
  }
  .roll-box.placed {
    visibility: visible;
  }
  .roll-box.near-left {
    flex-direction: row-reverse;
  }
  .heading {
    margin: 0 0 calc(var(--gap) * 0.4);
    font-size: calc(var(--target) * 0.3);
    line-height: 1.15;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    transition: opacity 400ms ease;
  }
  .heading.past {
    opacity: 0.45;
  }
  /* One size for every column (prompt 125): a title, a line or two of small print and six rows, or the dice of a
     throw and what they came to. The dice in, or the next ask beside it, nothing in a column moves. */
  .column {
    flex: none;
    width: calc(var(--target) * 5.2);
    min-height: calc(var(--target) * 7);
    transition: opacity 400ms ease;
  }
  /* A choice is tapped in the box: each a full touch target, the rest of the box still only read. */
  .column.choice li {
    padding: 0;
    border: 0;
  }
  .column.choice li:not(:has(.pick)) {
    min-height: var(--target);
    padding: 0 calc(var(--gap) * 0.5);
    border: 2px solid transparent;
  }
  .column.choice li.chosen:not(:has(.pick)) {
    border-color: var(--ink);
  }
  .pick {
    flex: 1;
    display: flex;
    align-items: center;
    gap: calc(var(--gap) * 0.6);
    min-height: var(--target);
    padding: 0 calc(var(--gap) * 0.5);
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: #fffaf0;
    color: inherit;
    font: inherit;
    font-weight: 700;
    text-align: left;
    cursor: pointer;
  }
  .thrown.awaited .face {
    border-style: dashed;
    background: transparent;
    opacity: 0.55;
  }
  /* A result no longer the news stays, dimmed, until the next takes its place. */
  .column.past {
    opacity: 0.6;
  }
  li.invalid .what {
    text-decoration: line-through;
    opacity: 0.7;
  }
  .column.blank {
    opacity: 0;
    transition: none;
  }
  .column.aside.gliding {
    transition: transform 450ms ease;
  }
  /* No staging (the scenarios' build): nothing fades either. */
  .roll-box.still .heading,
  .roll-box.still .column {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .heading,
    .column,
    .column.aside.gliding {
      transition: none;
    }
  }
  /* The natives the ask is about (prompt 120): how many they are, plain under the title. */
  .group {
    margin: 0 0 calc(var(--gap) * 0.3);
    font-weight: 700;
  }
  .hint {
    margin: 0 0 calc(var(--gap) * 0.4);
    font-size: 0.9em;
  }
  .thrown {
    margin: calc(var(--gap) * 0.4) 0 0;
    display: flex;
    gap: calc(var(--gap) * 0.4);
  }
  .result {
    margin: calc(var(--gap) * 0.4) 0 0;
    padding: 2px calc(var(--gap) * 0.5);
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--accent);
    font-weight: 700;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
  }
  li {
    display: flex;
    align-items: center;
    gap: calc(var(--gap) * 0.6);
    padding: 2px calc(var(--gap) * 0.5);
    border: 2px solid transparent;
    border-radius: 6px;
  }
  .face {
    flex: none;
    width: 1.5em;
    height: 1.5em;
    display: grid;
    place-items: center;
    border: 2px solid var(--ink);
    border-radius: 4px;
    background: #fffaf0;
    font-weight: 700;
  }
  .what small {
    font-size: 0.8em;
    opacity: 0.8;
  }
  .again {
    flex: none;
    margin-left: auto;
    padding-left: calc(var(--gap) * 0.6);
    font-size: 0.8em;
    font-weight: 700;
    opacity: 0.7;
  }
  li.chosen {
    border-color: var(--ink);
    background: var(--accent);
    font-weight: 700;
  }
  li.passed {
    opacity: 0.45;
  }
</style>
