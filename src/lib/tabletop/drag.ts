// A panel dragged about by any part of it that is not a control (PROMPTS.md, prompts 45 and 128), kept inside the
// viewport: the panels at the seats' edges and the standings at the game's end.
export interface Offset {
  x: number;
  y: number;
}
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const CONTROLS = 'button, input, select, textarea, a, canvas, [role="button"], [role="menu"], [role="slider"]';

/** The offset wanted, trimmed so that the panel, now standing at `box` with offset `now`, stays within the viewport. */
export function keepInside(want: Offset, now: Offset, box: Box, viewport: { w: number; h: number }): Offset {
  let { x, y } = want;
  const sx = x - now.x;
  const sy = y - now.y;
  if (box.left + sx < 0) x = now.x - box.left;
  if (box.right + sx > viewport.w) x = now.x + viewport.w - box.right;
  if (box.top + sy < 0) y = now.y - box.top;
  if (box.bottom + sy > viewport.h) y = now.y + viewport.h - box.bottom;
  return { x, y };
}

/** Follow the pointer that went down on the panel until it is lifted; a control pressed is left to do its own work. */
export function dragPanel(e: PointerEvent, el: HTMLElement | undefined, offset: () => Offset, viewport: () => { w: number; h: number }, moved: (to: Offset) => void) {
  if (e.button !== 0 || !el) return;
  if ((e.target as HTMLElement).closest(CONTROLS)) return;
  const start = offset();
  const from = { x: e.clientX - start.x, y: e.clientY - start.y };
  const move = (m: PointerEvent) => moved(keepInside({ x: m.clientX - from.x, y: m.clientY - from.y }, offset(), el.getBoundingClientRect(), viewport()));
  const drop = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', drop);
    window.removeEventListener('pointercancel', drop);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', drop);
  e.preventDefault();
}
