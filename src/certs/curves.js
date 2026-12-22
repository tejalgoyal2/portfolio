/**
 * The equations behind the certificates (src/data/certificates.js says which
 * certificate gets which). Every curve is worked out here, live, from the
 * equation shown beside it: nothing is a stored picture.
 *
 *   make(p)  the points for one value of its number, inside a unit circle:
 *            { xy: [x0, y0, x1, y1, …], brk: 1 where a new stroke starts }
 *   p        the certificate's own value; lo and hi are how far a visitor can push it
 *   step     round the number to this (some only make sense in whole steps)
 *   dots     drawn as points rather than a line
 *   glide    the same points travel to their new places when the number changes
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
function flow(f, start, dt, n, skip, shadow) {
  const s = sheet();
  let v = start;
  const add = (a, b, h) => [a[0] + b[0] * h, a[1] + b[1] * h, a[2] + b[2] * h];
  for (let i = 0; i < n + skip; i++) {
    const a = f(v);
    const b = f(add(v, a, dt / 2));
    const c = f(add(v, b, dt / 2));
    const d = f(add(v, c, dt));
    v = [0, 1, 2].map((j) => v[j] + (dt / 6) * (a[j] + 2 * b[j] + 2 * c[j] + d[j]));
    if (i >= skip) s[i > skip ? 'to' : 'move'](...shadow(v));
  }
  return s.done('box');
}

export const lorenz = (rho) =>
  flow(([x, y, z]) => [10 * (y - x), x * (rho - z) - y, x * y - (8 / 3) * z], [1, 1, rho - 1], 0.009, 5200, 300, ([x, y, z]) => [x * 0.9 + y * 0.25, -z]);

export const thomas = (b) =>
  flow(([x, y, z]) => [sin(y) - b * x, sin(z) - b * y, sin(x) - b * z], [1.1, 0, -0.4], 0.09, 5200, 600, ([x, y, z]) => [(x - y) / sqrt(2), (x + y - 2 * z) / sqrt(6)]);

function orbit(f, start, n, skip = 60, how = 'box') {
  const s = sheet(true);
  let [x, y] = start;
  for (let i = 0; i < n + skip; i++) {
    [x, y] = f(x, y);
    if (!(abs(x) < 1e4 && abs(y) < 1e4)) break;
    if (i >= skip) s.to(x, y);
  }
  return s.done(how);
}
const DOTS = 14000;
export const clifford = (a, b = 1.6, c = 1, d = 0.7) => orbit((x, y) => [sin(a * y) + c * cos(a * x), sin(b * x) + d * cos(b * y)], [0.1, 0.1], DOTS);
export const dejong = (a, b = -2.3, c = 2.4, d = -2.1) => orbit((x, y) => [sin(a * y) - cos(b * x), sin(c * x) - cos(d * y)], [0.1, 0.1], DOTS);
export const mira = (a, b = 1) => {
  const g = (x) => a * x + (2 * (1 - a) * x * x) / (1 + x * x);
  return orbit((x, y) => {
    const nx = b * y + g(x);
    return [nx, -x + g(nx)];
  }, [0.1, 0.1], DOTS);
};
export const hopalong = (a, b = 1, c = 0) => orbit((x, y) => [y - sign(x) * sqrt(abs(b * x - c)), a - x], [0, 0], DOTS);
export const icon = (l, n = 5, al = 5, be = -1.9, ga = 1, om = 0.188) =>
  orbit((x, y) => {
    // conj(z)^(n-1) and Re(z^n)
    let zr = 1;
    let zi = 0;
    for (let i = 0; i < n - 1; i++) [zr, zi] = [zr * x - zi * y, zr * y + zi * x];
    const re = zr * x - zi * y;
    const p = l + al * (x * x + y * y) + be * re;
    return [p * x - om * y + ga * zr, p * y + om * x - ga * zi];
  }, [0.01, 0.003], DOTS, 200, 'origin');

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
