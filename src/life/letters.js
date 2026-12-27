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

/**
 * `fn(ms so far)` every frame for `ms`, or until it returns true, then `end()`. Like an
 * animation: it's `finished`, or it's cancelled.
 */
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
    if (fn(at) === true) at = ms;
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
