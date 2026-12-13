import { gsap } from 'gsap';

/**
 * What a headline's letters need to act something out (src/life/headPlay.js): where a
 * letter's ink really is, a clock, and a letter drawn as a shape that can change.
 */

const pad = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');

/** Where a letter's ink is inside its box, in px: a box has air in it, and things land on ink. */
export function inkOf(el) {
  const cs = getComputedStyle(el);
  const size = parseFloat(cs.fontSize);
  pad.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const text = cs.textTransform === 'uppercase' ? el.textContent.toUpperCase() : el.textContent;
  const m = pad.measureText(text);
  const [up, down] = [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent];
  const base = (el.offsetHeight - up - down) / 2 + up;
  return { size, base, top: base - m.actualBoundingBoxAscent, bottom: base + m.actualBoundingBoxDescent, across: m.actualBoundingBoxRight + m.actualBoundingBoxLeft, wide: el.offsetWidth };
}

/** `fn(ms so far)` every frame for `ms`, then `end()`. Like an animation: it's `finished`, or it's cancelled. */
export function run(ms, fn, end) {
  let at = 0;
  let settle;
  const finished = new Promise((yes, no) => (settle = { yes, no }));
  const over = (how) => {
    gsap.ticker.remove(tick);
    end?.();
    how();
  };
  const tick = (_, dt) => {
    at = Math.min(ms, at + Math.min(50, dt));
    fn(at);
    if (at === ms) over(settle.yes);
  };
  fn(0);
  gsap.ticker.add(tick);
  finished.catch(() => {});
  return { finished, cancel: () => at < ms && over(settle.no) };
}

/** The same, for a letter that only moves: worked out beforehand, and then it's the browser's. */
export function track(el, ms, fn) {
  const n = Math.round(ms / 16);
  return el.animate(Array.from({ length: n + 1 }, (_, i) => ({ transform: fn((i / n) * ms) })), { duration: ms });
}

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const mix = (a, b, t) => a + (b - a) * t;
/** 0 to 1 between two moments, easing both ends. */
export const between = (t, a, b) => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** What landing does to something soft: 1 is flat, 0 is itself again. `t` ms since it landed. */
export const thud = (t, how = 1, long = 62) => (t < 0 ? 0 : how * Math.exp(-t / long) * Math.cos(t / (long * 0.62)));

/**
 * A letter as a shape, over the real one, which steps out until it's done. The shape is
 * in the font's own numbers: 1000 to the em, up from the baseline.
 */
export function actor(char, parts = 1) {
  const { size, base } = inkOf(char);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'kh-actor');
  svg.setAttribute('viewBox', '0 -1000 1000 1000');
  svg.setAttribute('aria-hidden', 'true');
  Object.assign(svg.style, { left: `${char.offsetLeft}px`, top: `${char.offsetTop + base - size}px`, width: `${size}px`, height: `${size}px` });
  svg.innerHTML = `<g transform="scale(1 -1)">${'<path/>'.repeat(parts)}</g>`;
  char.parentElement.append(svg);
  char.classList.add('is-acting');
  return {
    svg,
    size,
    paths: [...svg.querySelectorAll('path')],
    leave() {
      svg.remove();
      char.classList.remove('is-acting');
    },
  };
}

/** A stroke of a pen that's pressed harder in some places than others: `pts` [x, y, how thick], as far as `upTo` (0 to 1). */
export function brush(pts, upTo) {
  const last = upTo * (pts.length - 1);
  const n = Math.floor(last);
  if (last < 0.6) return '';
  const line = pts.slice(0, n + 1);
  if (last > n) line.push(pts[n].map((v, i) => mix(v, pts[n + 1][i], last - n)));
  const [left, right] = [[], []];
  line.forEach(([x, y, w], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [((a[1] - b[1]) / l) * w * 0.5, ((b[0] - a[0]) / l) * w * 0.5];
    left.push([x + nx, y + ny]);
    right.unshift([x - nx, y - ny]);
  });
  const p = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const ew = line.at(-1)[2];
  const r = (ew / 2).toFixed(1);
  const r0 = (line[0][2] / 2).toFixed(1);
  return `M${left.map(p).join('L')}A${r} ${r} 0 0 0 ${p(right[0])}L${right.slice(1).map(p).join('L')}A${r0} ${r0} 0 0 0 ${p(left[0])}Z`;
}

/** Points along a cubic, for a brush. */
export const along = ([a, b, c, d], n, thick) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const at = (k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    return [at(0), at(1), thick(t)];
  });
