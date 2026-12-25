import { describe, expect, it } from 'vitest';
import { distances } from '../../src/opening/distances';
import { HOME } from '../../src/opening/letterpress';
import { SETTING } from '../../src/life/setting';

/** A w×h picture (RGBA) with a solid block of ink in it. */
function block(w, h, [x0, y0, x1, y1]) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px[(y * w + x) * 4 + 3] = 255;
  return px;
}

describe('letterpress', () => {
  it('knows how far each pixel is from the edge of the ink', () => {
    const w = 40;
    const d = distances(block(w, 30, [10, 10, 30, 20]), w, 30);
    const at = (x, y) => d[y * w + x];
    expect(at(20, 15)).toBeLessThan(-3); // well inside
    expect(at(10, 15)).toBeCloseTo(-1, 5); // the last row of ink
    expect(at(9, 15)).toBeCloseTo(1, 5); // the first without
    expect(at(4, 15)).toBeCloseTo(6, 5); // straight across
    expect(at(7, 6)).toBeCloseTo(5, 5); // and round a corner: 3, 4, 5
    expect(distances(block(w, 30, [10, 10, 30, 20]), w, 30, 2)[6 * w + 7]).toBeCloseTo(2.5, 5); // two pixels to one
  });
  it('the page sets itself from the name down', () => {
    const order = Object.values(SETTING);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(HOME + SETTING.rules).toBeGreaterThan(0.8); // not while the name is still in pieces mid-page
  });
});
