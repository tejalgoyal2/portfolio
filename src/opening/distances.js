/*
 * How far everything in a picture is from the edge of the ink in it. It's the one
 * slow sum in the opening, so it's done ahead of time on a thread of its own
 * (distances.worker.js), and only here if that isn't back yet.
 */

/** One row (or column) of a distance transform: how far, squared, to the nearest `f` of 0. */
function sweep(g, at, step, n, f, v, z) {
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  f[0] = g[at];
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    f[q] = g[at + q * step];
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    v[++k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    g[at + q * step] = f[r] + (q - r) * (q - r);
  }
}

/** How far each pixel of a picture is from the edge of the ink in it; less than 0 inside. In pixels, or in whatever there are `q` pixels to. */
export function distances(alpha, w, h, q = 1) {
  const n = w * h;
  const out = new Float32Array(n);
  const into = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = alpha[i * 4 + 3] / 255;
    const d = 0.5 - a;
    out[i] = a >= 1 ? 0 : a <= 0 ? 1e20 : Math.max(0, d) ** 2;
    into[i] = a >= 1 ? 1e20 : a <= 0 ? 0 : Math.max(0, -d) ** 2;
  }
  const m = Math.max(w, h);
  const f = new Float64Array(m);
  const v = new Uint16Array(m);
  const z = new Float64Array(m + 1);
  for (const g of [out, into]) {
    for (let x = 0; x < w; x++) sweep(g, x, w, h, f, v, z);
    for (let y = 0; y < h; y++) sweep(g, y * w, 1, w, f, v, z);
  }
  for (let i = 0; i < n; i++) out[i] = (Math.sqrt(out[i]) - Math.sqrt(into[i])) / q;
  return out;
}
