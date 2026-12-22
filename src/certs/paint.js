/**
 * Puts a curve's points on a canvas: a hairline or a scatter of dots, its
 * colour shifting along its length so you can see which way it was drawn.
 */
export const SHADES = 16;

export function shades([a, b]) {
  let d = ((b - a + 540) % 360) - 180; // the short way round
  return Array.from({ length: SHADES }, (_, i) => `oklch(48% 0.165 ${(a + (d * i) / (SHADES - 1) + 360) % 360})`);
}

/** Match the canvas to its box; true if it changed size. */
export function fit(cv) {
  const w = Math.round(cv.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
  if (!w || cv.width === w) return false;
  cv.width = cv.height = w;
  return true;
}

/**
 * Draw points `from` to `to` (0 to 1 of the way along).
 *   k      device pixels per CSS pixel
 *   line, dot   how strongly to draw as each (a curve changing from one to the other is both)
 */
export function paint(g, c, colours, { from = 0, to = 1, k = 2, width = 1, line = c.dots ? 0 : 1, dot = c.dots ? 1 : 0 } = {}) {
  const S = g.canvas.width / 2;
  const R = S - 4 * k;
  const { xy, brk, n } = c;
  const a = Math.floor(from * n);
  const b = Math.floor(to * n);
  const per = n / SHADES;
  g.lineJoin = g.lineCap = 'round';
  g.lineWidth = width * k;
  const big = n < 1500;
  const z = (big ? 3.4 : 1) * k * Math.max(1, S / k / (big ? 170 : 210)) * (S / k < 80 ? (big ? 0.42 : 0.7) : 1);
  for (let s = Math.floor(a / per); s < SHADES && s * per < b; s++) {
    const i0 = Math.max(a, Math.floor(s * per));
    const i1 = Math.min(b, Math.floor((s + 1) * per));
    g.strokeStyle = g.fillStyle = colours[s];
    if (line > 0.01) {
      g.globalAlpha = line;
      g.beginPath();
      if (i0 > 0) g.moveTo(S + xy[2 * i0 - 2] * R, S + xy[2 * i0 - 1] * R);
      for (let i = i0; i < i1; i++) {
        const x = S + xy[2 * i] * R;
        const y = S + xy[2 * i + 1] * R;
        if (brk[i] || i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    if (dot > 0.01) {
      g.globalAlpha = dot * (big ? 1 : 0.8);
      if (big) {
        g.beginPath();
        for (let i = i0; i < i1; i++) {
          const x = S + xy[2 * i] * R;
          const y = S + xy[2 * i + 1] * R;
          g.moveTo(x + z / 2, y);
          g.arc(x, y, z / 2, 0, 7);
        }
        g.fill();
      } else {
        for (let i = i0; i < i1; i++) g.fillRect(S + xy[2 * i] * R - z / 2, S + xy[2 * i + 1] * R - z / 2, z, z);
      }
    }
  }
  g.globalAlpha = 1;
}

const nowhere = { xy: new Float32Array(2), brk: new Uint8Array(1), n: 1 };

/**
 * One curve partway to becoming another. Points leave in the order they were
 * drawn, so the change runs along the line instead of happening all at once.
 */
export function between(a, b, t) {
  const n = Math.max(a.n, b.n);
  const xy = new Float32Array(n * 2);
  const brk = new Uint8Array(n);
  const few = Math.min(a.n, b.n);
  let la = -1;
  for (let i = 0; i < n; i++) {
    const ia = Math.floor((i * a.n) / n);
    const ib = Math.floor((i * b.n) / n);
    let u = Math.min(1, Math.max(0, t * 1.5 - (Math.floor((i * few) / n) / few) * 0.5));
    u = u * u * (3 - 2 * u);
    xy[2 * i] = a.xy[2 * ia] + (b.xy[2 * ib] - a.xy[2 * ia]) * u;
    xy[2 * i + 1] = a.xy[2 * ia + 1] + (b.xy[2 * ib + 1] - a.xy[2 * ia + 1]) * u;
    brk[i] = u < 0.5 ? (ia !== la ? a.brk[ia] : 0) : b.brk[ib];
    la = ia;
  }
  return { xy, brk, n };
}
export { nowhere };
