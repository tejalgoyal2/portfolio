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
  const inside = (x, y) => hypot(x, y) <= S;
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
