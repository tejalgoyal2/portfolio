import { describe, expect, it } from 'vitest';
import { AT, FPS, easing } from '../../src/opening/film';

describe('film', () => {
  it('goes in order, and the sound of the sword goes with it', () => {
    const order = ['enter', 'still', 'look', 'shut', 'coil', 'thumb', 'go', 'there', 'hand', 'slide', 'scrape', 'click', 'close', 'split', 'off', 'last'].map((k) => AT[k]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // sword.m4a has the click this long after the blade starts to move (src/life/sound.js)
    expect((AT.click - AT.scrape) / FPS).toBeCloseTo(0.1668, 3);
  });
  it('only gives up sharpness where it would stutter', () => {
    expect(easing(2)).toBe(1);
    expect(easing(11)).toBe(1);
    expect(easing(16)).toBeCloseTo(0.75, 2);
    expect(easing(200)).toBe(0.42);
  });
});
