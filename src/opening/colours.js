/** A colour from the page's own tokens, as [r, g, b] from 0 to 1. */
export function token(name) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name);
  g.fillRect(0, 0, 1, 1);
  return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255);
}
/** The same, as CSS. */
export const cssOf = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
