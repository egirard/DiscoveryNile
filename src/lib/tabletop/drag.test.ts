import { describe, expect, it } from 'vitest';
import { keepInside } from './drag';

const viewport = { w: 1000, h: 600 };
const box = { left: 400, right: 600, top: 200, bottom: 400 };

describe('keepInside (prompts 45 and 128)', () => {
  it('lets a panel go where it is taken within the viewport', () => {
    expect(keepInside({ x: -150, y: 90 }, { x: 0, y: 0 }, box, viewport)).toEqual({ x: -150, y: 90 });
  });
  it('stops it at each edge', () => {
    expect(keepInside({ x: -900, y: -900 }, { x: 0, y: 0 }, box, viewport)).toEqual({ x: -400, y: -200 });
    expect(keepInside({ x: 900, y: 900 }, { x: 0, y: 0 }, box, viewport)).toEqual({ x: 400, y: 200 });
  });
  it('counts from the offset the panel already has', () => {
    // Already 100 to the right: home is 300 to 500, so it may go 500 at most.
    expect(keepInside({ x: 900, y: 0 }, { x: 100, y: 0 }, box, viewport)).toEqual({ x: 500, y: 0 });
  });
});
