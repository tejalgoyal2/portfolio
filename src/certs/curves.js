/**
 * The equations behind the certificates (src/data/certificates.js says which
 * certificate gets which). Every curve is worked out here, live, from the
 * equation shown beside it: nothing is a stored picture.
 *
 *   make(p)  the points for one value of its number, inside a unit circle:
 *            { xy: [x0, y0, x1, y1, …], brk: 1 where a new stroke starts }
 *   p        the certificate's own value; lo and hi are how far a visitor can push it
 *   step     round the number to this (some only make sense in whole steps)
 */
const TAU = Math.PI * 2;
const { sin, cos, exp, sqrt, abs, sign, hypot, floor } = Math;

function sheet(dots) {
  const xy = [];
  const brk = [];
  return {
    move: (x, y) => (xy.push(x, y), brk.push(1)),
    to: (x, y) => (xy.push(x, y), brk.push(dots ? 1 : 0)),
    done: (fit) => {
      const out = Float32Array.from(xy);
      if (fit) fitTo(out, fit);
      return { xy: out, brk: Uint8Array.from(brk), n: brk.length };
    },
  };
}

// scale into the unit circle: about the origin ('origin'), or about its own middle ('box')
function fitTo(xy, how) {
  let cx = 0;
  let cy = 0;
  if (how === 'box') {
    let [a, b, c, d] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < xy.length; i += 2) {
      a = Math.min(a, xy[i]);
      b = Math.max(b, xy[i]);
      c = Math.min(c, xy[i + 1]);
      d = Math.max(d, xy[i + 1]);
    }
    cx = (a + b) / 2;
    cy = (c + d) / 2;
  }
  let r = 1e-9;
  for (let i = 0; i < xy.length; i += 2) r = Math.max(r, hypot(xy[i] - cx, xy[i + 1] - cy));
  for (let i = 0; i < xy.length; i += 2) {
    xy[i] = (xy[i] - cx) / r;
    xy[i + 1] = (xy[i + 1] - cy) / r;
  }
}

/* ── spirals ──────────────────────────────────────────────────────────── */
export function dive(deg) {
  const s = sheet();
  const k = 1 / Math.tan((deg * Math.PI) / 180);
  const arms = 36;
  const from = Math.log(0.035) / k;
  for (let a = 0; a < arms; a++) {
    for (let i = 0; i <= 90; i++) {
      const th = from * (1 - i / 90);
      const r = exp(k * th);
      const t = th + (a / arms) * TAU;
      s[i ? 'to' : 'move'](r * cos(t), r * sin(t));
    }
  }
  return s.done();
}

export function seeds(deg) {
  const s = sheet(true);
  const N = 620;
  for (let n = 1; n <= N; n++) {
    const r = sqrt(n / N) * 0.98;
    const t = (n * deg * Math.PI) / 180;
    s.to(r * cos(t), r * sin(t));
  }
  return s.done();
}

export function ramp(p) {
  const s = sheet();
  const M = 12;
  const L = 4.6;
  const n = 420;
  const px = [0];
  const py = [0];
  for (let i = 1; i <= n; i++) {
    const a = ((i - 0.5) / n) * L;
    px.push(px[i - 1] + (cos(a ** p) * L) / n);
    py.push(py[i - 1] + (sin(a ** p) * L) / n);
  }
  for (let m = 0; m < M; m++) {
    const c = cos((m / M) * TAU);
    const d = sin((m / M) * TAU);
    for (let i = 0; i <= n; i++) s[i ? 'to' : 'move'](px[i] * c - py[i] * d, px[i] * d + py[i] * c);
  }
  return s.done('origin');
}

export function roots(count) {
  const s = sheet();
  let t = 0;
  const pts = [[1, 0]];
  for (let n = 1; n <= count; n++) {
    t += Math.atan(1 / sqrt(n));
    pts.push([sqrt(n + 1) * cos(t), sqrt(n + 1) * sin(t)]);
  }
  s.move(0, 0);
  s.to(1, 0);
  for (let i = 1; i < pts.length; i++) {
    s.to(...pts[i]);
    s.to(0, 0);
    s.move(...pts[i]);
  }
  return s.done('box');
}

/* ── arithmetic on a clock ────────────────────────────────────────────── */
const chord = (s, a, b, cuts = 1) => {
  const [ax, ay, bx, by] = [sin(a), -cos(a), sin(b), -cos(b)];
  for (let i = 0; i <= cuts; i++) s[i ? 'to' : 'move'](ax + ((bx - ax) * i) / cuts, ay + ((by - ay) * i) / cuts);
};

export function times(k) {
  const s = sheet();
  const m = 240;
  for (let n = 0; n < m; n++) chord(s, (n / m) * TAU, ((n * k) / m) * TAU, 12);
  return s.done();
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a * b) / gcd(a, b);
export function dateSum(month, day, year) {
  const s = sheet();
  const N = lcm(lcm(month, day), year);
  let x = 0;
  let y = 0;
  s.move(0, 0);
  for (let n = 1; n <= N; n++) {
    const f = ((n % month) / month + ((n * n) % day) / day + ((n * n * n) % year) / year) * TAU;
    x += cos(f);
    y += sin(f);
    s.to(x, y);
  }
  return s.done('box');
}

export function powers(g, m = 211) {
  const s = sheet();
  let v = 1;
  for (let n = 1; n < m; n++) {
    v = (v * g) % m;
    chord(s, (n / m) * TAU, (v / m) * TAU, 12);
  }
  return s.done();
}

export function elliptic(a) {
  const s = sheet();
  const S = 3.1;
  const f = (x, b) => x * x * x + a * x + b;
  const inside = (x, y) => x * x + y * y <= S * S;
  for (let b = -13; b <= 13.01; b += 1) {
    // the stretches of x where the curve exists
    const runs = [];
    let run = null;
    const st = 0.012;
    for (let x = -S; x <= S; x += st) {
      const v = f(x, b);
      if (v >= 0) {
        if (!run) {
          let lo = x - st;
          let hi = x;
          for (let i = 0; i < 24; i++) f((lo + hi) / 2, b) >= 0 ? (hi = (lo + hi) / 2) : (lo = (lo + hi) / 2);
          run = x > -S ? [[hi, 0]] : [];
        }
        run.push([x, sqrt(v)]);
      } else if (run) {
        let lo = x - st;
        let hi = x;
        for (let i = 0; i < 24; i++) f((lo + hi) / 2, b) >= 0 ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2);
        run.push([lo, 0]);
        runs.push(run);
        run = null;
      }
    }
    if (run) runs.push(run);
    for (const r of runs) {
      let on = false;
      for (const [x, y] of [...r.map(([x, y]) => [x, -y]).reverse(), ...r]) {
        if (inside(x, y)) s[on ? 'to' : 'move'](x / S, -y / S);
        on = inside(x, y);
      }
    }
  }
  return s.done();
}

/* ── strange attractors ───────────────────────────────────────────────── */
// Many short runs, not one long one: the picture's the same, but a long run forgets where it
// began, so nudging the number would redraw it all somewhere else. They set off from points
// along one long run at the equation's own number, `home`. `path` is one longer run, to follow.
function flow(f, home, start, dt, skip, shadow) {
  const RUNS = 36;
  const LONG = 150;
  const add = (a, b, h) => [a[0] + b[0] * h, a[1] + b[1] * h, a[2] + b[2] * h];
  const step = (p, v) => {
    const a = f(p, v);
    const b = f(p, add(v, a, dt / 2));
    const c = f(p, add(v, b, dt / 2));
    const d = f(p, add(v, c, dt));
    return [0, 1, 2].map((j) => v[j] + (dt / 6) * (a[j] + 2 * b[j] + 2 * c[j] + d[j]));
  };
  let from = null;
  return (p) => {
    if (!from) {
      from = [];
      let v = start;
      for (let i = 0; i < 400 + RUNS * LONG; i++) {
        if (i >= 400 && (i - 400) % LONG === 0) from.push(v);
        v = step(home, v);
      }
    }
    const s = sheet();
    const run = (v, long) => {
      for (let i = 0; i < skip + long; i++) {
        v = step(p, v);
        if (i >= skip) s[i > skip ? 'to' : 'move'](...shadow(v));
      }
    };
    for (const v of from) run(v, LONG + 1);
    run(from[0], 2600);
    const { xy, brk, n } = s.done('box');
    const m = RUNS * (LONG + 1);
    return { xy: xy.subarray(0, 2 * m), brk: brk.subarray(0, m), n: m, path: { xy: xy.subarray(2 * m), brk: brk.subarray(m), n: n - m } };
  };
}

export const lorenz = flow((rho, [x, y, z]) => [10 * (y - x), x * (rho - z) - y, x * y - (8 / 3) * z], 28, [1, 1, 27], 0.009, 60, ([x, y, z]) => [x * 0.9 + y * 0.25, -z]);
export const thomas = flow((b, [x, y, z]) => [sin(y) - b * x, sin(z) - b * y, sin(x) - b * z], 0.19, [1.1, 0, -0.4], 0.09, 60, ([x, y, z]) => [(x - y) / sqrt(2), (x + y - 2 * z) / sqrt(6)]);

/**
 * A cloud of dots from one map, f(p). The dots are one long walk at the map's own
 * number, `home`. At any other number, that same cloud is taken `hops` more steps
 * by the new map. At home that changes nothing (the cloud maps onto itself), and
 * away from it the cloud folds smoothly into its next shape, every dot keeping its
 * place. Walking it afresh each time would scatter all of them on every nudge.
 */
const DOTS = 14000;
function cloud(f, home, start, { hops = 7, skip = 60, how = 'box' } = {}) {
  let walk = null;
  return (p) => {
    if (!walk) {
      walk = [];
      let at = start;
      for (let i = 0; i < DOTS + skip; i++) {
        at = f(home, at[0], at[1]);
        if (i >= skip) walk.push(at);
      }
    }
    const s = sheet(true);
    for (const dot of walk) {
      let at = dot;
      if (p !== home) for (let i = 0; i < hops; i++) at = f(p, at[0], at[1]);
      s.to(at[0], at[1]);
    }
    return s.done(how);
  };
}
export const clifford = cloud((a, x, y) => [sin(a * y) + cos(a * x), sin(1.6 * x) + 0.7 * cos(1.6 * y)], -1.4, [0.1, 0.1]);
export const dejong = cloud((a, x, y) => [sin(a * y) - cos(2.3 * x), sin(2.4 * x) - cos(2.1 * y)], 1.4, [0.1, 0.1]);
export const mira = cloud((a, x, y) => {
  const g = (v) => a * v + (2 * (1 - a) * v * v) / (1 + v * v);
  const nx = y + g(x);
  return [nx, g(nx) - x];
}, -0.496, [0.1, 0.1]);
export const hopalong = cloud((a, x, y) => [y - sign(x) * sqrt(abs(0.05 * x - 0.5)), a - x], -11, [0, 0]);
export const icon = cloud((l, x, y) => {
  // conj(z)^5 and Re(z^6)
  let zr = 1;
  let zi = 0;
  for (let i = 0; i < 5; i++) [zr, zi] = [zr * x - zi * y, zr * y + zi * x];
  const m = l + 5 * (x * x + y * y) + 1.5 * (zr * x - zi * y);
  return [m * x + zr, m * y - zi];
}, -2.7, [0.01, 0.003], { skip: 200, how: 'origin' });

/* ── circles on circles ───────────────────────────────────────────────── */
// arms: [how big, how many turns, where it starts (in turns)]
export function circles(arms, n = 3000) {
  const s = sheet();
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * TAU;
    let x = 0;
    let y = 0;
    for (const [r, k, ph = 0] of arms) {
      x += r * cos(k * t + ph * TAU);
      y += r * sin(k * t + ph * TAU);
    }
    s[i ? 'to' : 'move'](x, -y);
  }
  return s.done('origin');
}

/* ── sand on a plate ──────────────────────────────────────────────────── */
const rnd = (n) => {
  const v = sin(n * 127.1 + 311.7) * 43758.5453;
  return v - floor(v);
};
export function sand(n, m) {
  const s = sheet(true);
  const P = Math.PI;
  for (let i = 0; i < 5200; i++) {
    let x = rnd(i);
    let y = rnd(i + 7919);
    for (let k = 0; k < 14; k++) {
      const f = cos(n * P * x) * cos(m * P * y) - cos(m * P * x) * cos(n * P * y);
      const gx = -n * P * sin(n * P * x) * cos(m * P * y) + m * P * sin(m * P * x) * cos(n * P * y);
      const gy = -m * P * cos(n * P * x) * sin(m * P * y) + n * P * cos(m * P * x) * sin(n * P * y);
      const q = f / (gx * gx + gy * gy + 6);
      x = Math.min(1, Math.max(0, x - q * gx));
      y = Math.min(1, Math.max(0, y - q * gy));
    }
    const loose = 0.012;
    s.to((x * 2 - 1 + (rnd(i + 31) - 0.5) * loose * 2) * 0.86, (y * 2 - 1 + (rnd(i + 57) - 0.5) * loose * 2) * 0.86);
  }
  return s.done();
}

/* ── the same step, again ─────────────────────────────────────────────── */
export function tree(deg) {
  const s = sheet();
  const a = (deg * Math.PI) / 180;
  const grow = (x, y, dir, len, depth) => {
    const nx = x + sin(dir) * len;
    const ny = y - cos(dir) * len;
    s.move(x, y);
    s.to(nx, ny);
    if (depth) {
      grow(nx, ny, dir - a, len * 0.74, depth - 1);
      grow(nx, ny, dir + a, len * 0.74, depth - 1);
    }
  };
  grow(0, 0, 0, 1, 10);
  return s.done('box');
}

export function fold(deg, folds) {
  const s = sheet();
  let dir = 0;
  let x = 0;
  let y = 0;
  s.move(0, 0);
  for (let k = 1; k <= 1 << folds; k++) {
    x += cos(dir);
    y += sin(dir);
    s.to(x, y);
    const odd = k / (k & -k);
    dir += (((odd % 4 === 1 ? 1 : -1) * deg) / 180) * Math.PI;
  }
  return s.done('box');
}

/* ── the ones everybody's met ─────────────────────────────────────────── */
// A plot, `side` to `side`: the same curve at every height from top to bottom, so it reads as
// one graph with some body to it. f(x) for x from -1 to 1
function ribbon(f, layers, n = 220) {
  const s = sheet();
  for (let j = -layers; j <= layers; j++) for (let i = 0; i <= n; i++) s[i ? 'to' : 'move']((i / n) * 1.96 - 0.98, -(j / layers) * f((i / n) * 2 - 1));
  return s.done();
}
/** y = a sin(x − t): it goes along as t does. */
export const sine = (a, t = 0) => ribbon((x) => 0.62 * a * sin(2.5 * Math.PI * x - t * 1.5), 9);
/** y = e^(−kx) sin x: a knock, and every swing smaller than the last. */
export const calm = (k, t = 0) => ribbon((x) => 0.86 * exp(-k * (x + 1) * 1.6) * sin(9.2 * (x + 1) + 0.35 - t * 2.2 * exp(-t * 0.5)), 9);

/** Where the nth of N marbles ends up, on a scale where one is one step of spread. */
export function normal(u) {
  // (Peter Acklam's; good to nine places, which is eight more than a marble needs)
  const [a, b, c, d] = [
    [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924],
    [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857],
    [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878],
    [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742],
  ];
  const poly = (k, x) => k.reduce((s, v) => s * x + v, 0);
  const p = Math.min(1 - 1e-6, Math.max(1e-6, u));
  if (p < 0.02425) return poly(c, sqrt(-2 * Math.log(p))) / (poly(d, sqrt(-2 * Math.log(p))) * sqrt(-2 * Math.log(p)) + 1);
  if (p > 0.97575) return -normal(1 - p);
  const [q, r] = [p - 0.5, (p - 0.5) ** 2];
  return (poly(a, r) * q) / (poly(b, r) * r + 1);
}
/** A heap of marbles, dropped through pins: how high it is at x, and all of them. */
export const heap = (s, x) => Math.min(1.6, 1.02 / s) * exp(-(x * x) / (2 * (0.3 * s) ** 2));
export function bell(s) {
  const out = sheet(true);
  const N = 5200;
  for (let i = 0; i < N; i++) {
    const x = normal((i + 0.5) / N) * 0.3 * s;
    if (abs(x) < 0.97) out.to(x, 0.72 - rnd(i) * heap(s, x));
    else out.to(sign(x) * 0.97 * rnd(i + 9), 0.72);
  }
  return out.done();
}

/* ── spare: not on the page yet (spare.js) ────────────────────────────── */
export function heart(beat) {
  const s = sheet();
  for (let k = 1; k <= 14; k++)
    for (let i = 0; i <= 160; i++) {
      const t = (i / 160) * TAU;
      const r = (k / 14) ** beat;
      s[i ? 'to' : 'move']((r * 16 * sin(t) ** 3) / 17, (-r * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t))) / 17);
    }
  return s.done();
}
/** The first `terms` waves of a square one, each sum on top of the last. */
export function square(terms) {
  const s = sheet();
  for (let k = 1; k <= terms; k++)
    for (let i = 0; i <= 420; i++) {
      const x = (i / 420) * 2 - 1;
      let y = 0;
      for (let j = 0; j < k; j++) y += sin((2 * j + 1) * TAU * x) / (2 * j + 1);
      s[i ? 'to' : 'move'](x * 0.98, -0.62 * y);
    }
  return s.done();
}
/** Everywhere a ball can go: thrown as hard at every angle, with g pulling it down. */
export function fountain(g) {
  const s = sheet();
  for (let k = 1; k < 48; k++) {
    const a = (k / 48) * Math.PI;
    const T = (2 * sin(a)) / g;
    for (let i = 0; i <= 60; i++) {
      const t = (i / 60) * T;
      s[i ? 'to' : 'move'](cos(a) * t, -(sin(a) * t - (g * t * t) / 2));
    }
  }
  return s.done('box');
}
/** Two stones in a pond, `gap` apart: every ring from each. */
export function ripples(gap, t = 0) {
  const s = sheet();
  for (const c of [-gap / 2, gap / 2])
    for (let k = 0; k < 15; k++) {
      const r = ((k + ((t * 0.5) % 1)) / 15) * 1.1 + 0.012;
      let on = false;
      for (let i = 0; i <= 150; i++) {
        const [x, y] = [c + r * cos((i / 150) * TAU), r * sin((i / 150) * TAU)];
        const inside = hypot(x, y) < 0.98;
        if (inside) s[on ? 'to' : 'move'](x, y);
        on = inside;
      }
    }
  return s.done();
}
/** Two planets, joined by a line every few days: `ratio` is how many times round one goes for each of the other's. */
export function dance(ratio) {
  const s = sheet();
  for (let i = 0; i < 640; i++) {
    const t = (i / 640) * 8 * TAU;
    const at = (r, w) => [r * cos(w), r * sin(w)];
    const [a, b] = [at(0.98, t), at(0.709, t * ratio)];
    for (let k = 0; k <= 6; k++) s[k ? 'to' : 'move'](a[0] + ((b[0] - a[0]) * k) / 6, a[1] + ((b[1] - a[1]) * k) / 6);
  }
  return s.done();
}
/** Where iron filings line up round a magnet, for an exponent of 2; and what if it weren't. */
export function magnet(p) {
  const s = sheet();
  for (const side of [-1, 1])
    for (let k = 1; k <= 16; k++) {
      const L = 0.09 * 1.22 ** k;
      let on = false;
      for (let i = 1; i < 150; i++) {
        const a = (i / 150) * Math.PI;
        const r = L * sin(a) ** p;
        const [x, y] = [side * r * sin(a), r * cos(a)];
        const inside = hypot(x, y) < 0.98;
        if (inside) s[on ? 'to' : 'move'](x, y);
        on = inside;
      }
    }
  return s.done();
}
export function rose(k) {
  const s = sheet();
  for (let j = 1; j <= 7; j++)
    for (let i = 0; i <= 900; i++) {
      const a = (i / 900) * TAU * 2;
      const r = 0.98 * (j / 7) * cos(k * a);
      s[i ? 'to' : 'move'](r * cos(a), r * sin(a));
    }
  return s.done();
}
/** Two notes at once, one across and one up: `n` to 3. */
export function notes(n, t = 0) {
  const s = sheet();
  for (let j = 0; j < 12; j++)
    for (let i = 0; i <= 420; i++) {
      const a = (i / 420) * TAU;
      s[i ? 'to' : 'move'](0.7 * sin(3 * a + j * 0.09 + t * 0.3), 0.7 * sin(n * a));
    }
  return s.done();
}
