import { clamp, hash, lerp } from '../life/spring';

/**
 * Puts a curve's points on a canvas: a hairline or a scatter of dots, in
 * colours that spread out from somewhere in the drawing.
 */

/** Match the canvas to its box; true if it changed size. */
export function fit(cv) {
  const w = Math.round(cv.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
  if (!w || cv.width === w) return false;
  cv.width = cv.height = w;
  return true;
}

/* ── colour ───────────────────────────────────────────────────────────── */
const near = (from, to) => from + ((((to - from + 540) % 360) + 360) % 360) - 180; // the short way round

/** A certificate's colours: three hues, and where they spread from. */
export function washOf(hue, at = [0, 0, 1]) {
  const a = hue[0];
  const b = near(a, hue[1]);
  return { hue: hue.length > 2 ? [a, b, near(b, hue[2])] : [a, (a + b) / 2, b], at };
}
export function mixWash(a, b, t) {
  const turn = near(a.hue[0], b.hue[0]) - b.hue[0]; // whole turns, the same for all three
  return { hue: a.hue.map((h, i) => lerp(h, b.hue[i] + turn, t)), at: a.at.map((v, i) => lerp(v, b.at[i], t)) };
}
// yellows need more light than blues to look like themselves
const tint = (h) => {
  const off = Math.abs(near(75, h) - 75);
  return `oklch(${(48 + 13 * Math.max(0, 1 - off / 45)).toFixed(1)}% 0.17 ${(((h % 360) + 360) % 360).toFixed(1)})`;
};
function gradient(g, { hue, at }) {
  const S = g.canvas.width / 2;
  const [x, y, r] = at;
  const w = g.createRadialGradient(S + x * S, S + y * S, 0, S + x * S, S + y * S, r * S);
  for (let i = 0; i <= 8; i++) {
    const u = i / 4;
    w.addColorStop(i / 8, tint(u < 1 ? lerp(hue[0], hue[1], u) : lerp(hue[1], hue[2], u - 1)));
  }
  return w;
}
// everything's drawn in black, then dyed at once
function dye(g, wash) {
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = gradient(g, wash);
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.globalCompositeOperation = 'source-over';
}

/* ── drawing ──────────────────────────────────────────────────────────── */
/** How big a dot is, for a drawing with this many. */
export function dotSize(n, k, side) {
  const S = side / 2 / k;
  const few = n < 1500;
  return (few ? 3.4 : 1.2) * k * Math.max(1, S / (few ? 170 : 210)) * (S < 80 ? (few ? 0.42 : 0.7) : 1);
}

function stroke(g, { xy, brk }, a, b, width) {
  const S = g.canvas.width / 2;
  const R = S - 4 * width.k;
  g.lineJoin = g.lineCap = 'round';
  g.lineWidth = width.w * width.k;
  g.beginPath();
  if (a > 0) g.moveTo(S + xy[2 * a - 2] * R, S + xy[2 * a - 1] * R);
  for (let i = a; i < b; i++) g[brk[i] || !i ? 'moveTo' : 'lineTo'](S + xy[2 * i] * R, S + xy[2 * i + 1] * R);
  g.stroke();
}
function scatter(g, xy, a, b, z, k) {
  const S = g.canvas.width / 2;
  const R = S - 4 * k;
  if (z > 2.4 * k) {
    g.beginPath();
    for (let i = a; i < b; i++) {
      const x = S + xy[2 * i] * R;
      const y = S + xy[2 * i + 1] * R;
      g.moveTo(x + z / 2, y);
      g.arc(x, y, z / 2, 0, 7);
    }
    g.fill();
  } else for (let i = a; i < b; i++) g.fillRect(S + xy[2 * i] * R - z / 2, S + xy[2 * i + 1] * R - z / 2, z, z);
}

/** Draw points `from` to `to` (0 to 1 of the way along), over what's there. k: device pixels per CSS pixel. */
export function paint(g, c, wash, { from = 0, to = 1, k = 2, width = 1 } = {}) {
  const a = Math.floor(from * c.n);
  const b = Math.floor(to * c.n);
  g.fillStyle = g.strokeStyle = '#000';
  g.globalAlpha = c.dots && c.n > 1500 ? 0.8 : 1;
  if (c.dots) scatter(g, c.xy, a, b, dotSize(c.n, k, g.canvas.width), k);
  else stroke(g, c, a, b, { w: width, k });
  dye(g, wash);
}

/** A frame of one drawing becoming another: what's left of the old line, the dust, what's there of the new line. */
export function paintDust(g, d, wash, { k, width }) {
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.fillStyle = g.strokeStyle = '#000';
  for (const [line, alpha] of [[d.was, d.wasA], [d.next, d.nextA]]) {
    if (!line || alpha < 0.01) continue;
    g.globalAlpha = alpha;
    stroke(g, line, 0, line.n, { w: width, k });
  }
  if (d.brk) {
    // strokes sliding to their new places
    g.globalAlpha = 1;
    stroke(g, { xy: d.x, brk: d.brk }, 0, d.n, { w: width, k });
  } else if (d.dotA > 0.01) {
    g.globalAlpha = d.dotA;
    scatter(g, d.x, 0, d.n, d.z, k);
  }
  dye(g, wash);
}

/* ── dust: how one drawing becomes another ────────────────────────────── */
/** n dots spaced evenly along a line. */
export function sprinkle({ xy, brk, n: m }, n) {
  let long = 0;
  for (let i = 1; i < m; i++) if (!brk[i]) long += Math.hypot(xy[2 * i] - xy[2 * i - 2], xy[2 * i + 1] - xy[2 * i - 1]);
  const out = new Float32Array(2 * n);
  const gap = long / n;
  let at = gap / 2; // how far along to the next dot
  let j = 0;
  for (let i = 1; i < m && j < n; i++) {
    if (brk[i]) continue;
    const dx = xy[2 * i] - xy[2 * i - 2];
    const dy = xy[2 * i + 1] - xy[2 * i - 1];
    const l = Math.hypot(dx, dy);
    while (at <= l && j < n) {
      out[2 * j] = xy[2 * i - 2] + (dx * at) / l;
      out[2 * j + 1] = xy[2 * i - 1] + (dy * at) / l;
      at += gap;
      j++;
    }
    at -= l;
  }
  for (; j < n; j++) out.copyWithin(2 * j, 0, 2); // (rounding can leave one over)
  return out;
}

// The dots in reading order: cut into upright strips with the same number in each, then top to
// bottom. `loose` frays the strips' edges, so they don't show when dots have a long way to go.
const STRIPS = 64;
function inOrder(xy, loose) {
  const n = xy.length / 2;
  const key = new Float64Array(n);
  const put = (v, i) => Math.floor((clamp(v, -2, 2) + 2) * 65536) * 32768 + i;
  for (let i = 0; i < n; i++) key[i] = put(xy[2 * i] + (loose ? (hash(i) - 0.5) * 0.09 : 0), i);
  key.sort();
  for (let s = 0; s < STRIPS; s++) {
    const strip = key.subarray(Math.floor((s * n) / STRIPS), Math.floor(((s + 1) * n) / STRIPS));
    for (let j = 0; j < strip.length; j++) {
      const i = strip[j] % 32768;
      strip[j] = put(xy[2 * i + 1], i);
    }
    strip.sort();
  }
  return Uint16Array.from(key, (v) => v % 32768);
}

/**
 * Send the dots `x` (moving at `v`) to `goal`, each to somewhere near where it
 * already is. Pairing them off in reading order is what keeps it calm: nothing
 * crosses the drawing to get to a place its neighbour could have gone.
 */
export function pair(x, v, goal, loose) {
  const a = inOrder(x, loose);
  const b = inOrder(goal, loose);
  const n = Math.max(a.length, b.length);
  const out = { n, x: new Float32Array(2 * n), v: new Float32Array(2 * n), to: new Float32Array(2 * n) };
  for (let r = 0; r < n; r++) {
    const i = a[Math.floor((r * a.length) / n)];
    const j = b[Math.floor((r * b.length) / n)];
    for (const q of [0, 1]) {
      out.x[2 * r + q] = x[2 * i + q];
      out.v[2 * r + q] = v ? v[2 * i + q] : 0;
      out.to[2 * r + q] = goal[2 * j + q];
    }
  }
  return out;
}
