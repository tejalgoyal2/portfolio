/**
 * Kern, who cuts the name in two (src/opening/cut.js tells him when). A printer by
 * trade: a hat folded from yesterday's paper, a long coat the colour of ink, a
 * red scarf, and a steel type ruler for a sword. His name is the word for the
 * space between two letters.
 *
 * He's a small puppet drawn on a canvas: joints and two-bone limbs, a scarf and
 * coat tails with some weight to them, and a handful of poses he moves between.
 * Units: he stands about 100 tall, feet at y = 0, up is negative, facing right.
 */
const TAU = Math.PI * 2;
const THIGH = 25;
const SHIN = 25;
const UPPER = 15.5;
const FORE = 15;
const BLADE = 50;
const mix = (a, b, t) => a + (b - a) * t;
const add = (p, a, d) => [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d];

//  hip     how far his hips are from standing over his own feet, and how high
//  lean    his back, forward from upright; nod, his head, on top of that
//  near    the foot nearer us, then far: [x, y, angle]
//  hand    the nearer hand from its shoulder; other, the far one
//  hold    1 when the nearer hand has the ruler's grip; out, how far it's drawn (0..1)
//  free    1 when the blade has left the sheath, at the angle `blade`
export const POSES = {
  stand: { hip: [0, -52.6], lean: 0.03, nod: 0.02, near: [5, 0, 0], far: [-6, 0, 0], hand: [3, 29], other: [6, 25], hold: 0, out: 0, free: 0, blade: 0, sheath: 2.72 },
  ready: { hip: [-1, -35], lean: 0.62, nod: -0.12, near: [21, 0, 0], far: [-29, 0, 0.25], hand: [6, 25], other: [4, 24], hold: 1, out: 0, free: 0, blade: 0, sheath: 2.98 },
  coil: { hip: [-4, -31], lean: 0.8, nod: -0.22, near: [22, 0, 0], far: [-34, 0, 0.35], hand: [4, 24], other: [4, 23], hold: 1, out: 0.05, free: 0, blade: 0, sheath: 3.05 },
  through: { hip: [2, -28], lean: 0.5, nod: -0.05, near: [31, 0, 0], far: [-41, 0, 0.55], hand: [28, 3], other: [-6, 24], hold: 1, out: 1, free: 1, blade: -0.16, sheath: 2.95 },
  hang: { hip: [1, -33], lean: 0.36, nod: 0.14, near: [26, 0, 0], far: [-33, 0, 0.4], hand: [22, 18], other: [2, 24], hold: 1, out: 1, free: 1, blade: 0.42, sheath: 2.95 },
  home: { hip: [0, -44], lean: 0.12, nod: 0.24, near: [13, 0, 0], far: [-16, 0, 0.1], hand: [6, 25], other: [4, 24], hold: 1, out: 0, free: 0, blade: 0, sheath: 2.8 },
  tip: { hip: [0, -52.6], lean: 0.05, nod: 0.2, near: [6, 0, 0], far: [-6, 0, 0], hand: [13, -17], other: [6, 25], hold: 0, out: 0, free: 0, blade: 0, sheath: 2.72 },
};

export function between(a, b, t) {
  const o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => mix(v, b[k][i], t)) : mix(a[k], b[k], t);
  return o;
}

const STRIDE = 31;
/** Walking: `d` is how far he has walked, so his feet never slide. */
export function walking(d) {
  const foot = (q) => {
    const u = ((q % 1) + 1) % 1;
    if (u < 0.56) return [mix(STRIDE * 0.56, -STRIDE * 0.56, u / 0.56), 0, u > 0.42 ? (u - 0.42) * 4 : u < 0.1 ? (u - 0.1) * 3 : 0];
    const v = (u - 0.56) / 0.44;
    const e = v * v * (3 - 2 * v);
    return [mix(-STRIDE * 0.56, STRIDE * 0.56, e), -8 * Math.sin(Math.PI * v), mix(0.56, -0.3, v)];
  };
  const q = d / (STRIDE * 2);
  const s = Math.sin(q * TAU + 0.6);
  return {
    ...POSES.stand,
    hip: [1, -50.2 + 1.3 * Math.cos(q * TAU * 2 + 0.7)],
    lean: 0.1,
    nod: 0.06,
    near: foot(q),
    far: foot(q + 0.5),
    hand: [2 - 11 * s, 27 - 2 * Math.abs(s)],
  };
}

/** Up on his toes or back on a heel, the boot stays on the ground. */
const ankle = (x, [fx, fy, a]) => [x + fx, fy - 4 - (a > 0 ? Math.sin(a) * 9.5 : -Math.sin(a) * 4)];

/** Where the middle joint of a two-part limb goes. `side` is the way it bends. */
function joint(a, b, l1, l2, side) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const k = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return { mid: add(a, base + side * k, l1), end: add(a, base, d) };
}

/** A strip of cloth: points on a string, each trailing the one before. */
class Cloth {
  constructor(n, link, { weight = 60, drag = 3.5, wind = 0 }) {
    Object.assign(this, { link, weight, drag, wind });
    this.p = Array.from({ length: n }, () => null);
  }
  step(root, dt, t, dir) {
    const p = this.p;
    if (!p[0]) p.forEach((_, i) => (p[i] = { x: root[0] - dir * i * this.link * 0.8, y: root[1] + i * this.link * 0.6, vx: 0, vy: 0 }));
    const n = Math.max(1, Math.ceil(dt / 0.006));
    const h = dt / n;
    for (let s = 0; s < n; s++) {
      for (let i = 1; i < p.length; i++) {
        const q = p[i];
        const k = i / p.length;
        q.ox = q.x;
        q.oy = q.y;
        const flap = Math.sin(t * 8 - i * 0.7) * this.wind * 0.7 * k;
        q.vx += (-dir * this.wind * (0.8 + 0.35 * Math.sin(t * 1.7 + i * 0.3)) - q.vx * this.drag) * h;
        q.vy += (this.weight + flap * 1.6 - q.vy * this.drag) * h;
        q.x += q.vx * h;
        q.y += q.vy * h;
      }
      p[0].x = root[0];
      p[0].y = root[1];
      for (let r = 0; r < 5; r++)
        for (let i = 1; i < p.length; i++) {
          const a = p[i - 1];
          const b = p[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1;
          const f = (d - this.link) / d;
          const w = i === 1 ? 1 : 0.5;
          b.x -= dx * f * w;
          b.y -= dy * f * w;
          if (i > 1) {
            a.x += dx * f * 0.5;
            a.y += dy * f * 0.5;
          }
        }
      for (let i = 1; i < p.length; i++) {
        const q = p[i];
        if (q.y > -0.6) q.y = -0.6; // the ground
        q.vx = Math.max(-900, Math.min(900, (q.x - q.ox) / h));
        q.vy = Math.max(-900, Math.min(900, (q.y - q.oy) / h));
      }
    }
  }
  moveBy(dx) {
    this.p.forEach((q) => q && (q.x += dx));
  }
}

const smooth = (g, pts, close) => {
  g.moveTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    const m = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    g.quadraticCurveTo(...pts[i], ...m);
  }
  g.lineTo(...pts[pts.length - 1]);
  if (close) g.closePath();
};

export class Kern {
  constructor(colours) {
    this.c = colours; // { ink, paper, red, deep }
    this.x = 0;
    this.scarf = [new Cloth(12, 4.3, { weight: 150, wind: 210, drag: 9 }), new Cloth(9, 4.1, { weight: 190, wind: 170, drag: 9 })];
    this.tail = [new Cloth(5, 8.2, { weight: 260, wind: 60, drag: 9 }), new Cloth(5, 7.6, { weight: 280, wind: 34, drag: 9 })];
  }

  /** Put him somewhere else at once, cloth and all; `whip` leaves his scarf behind him. */
  jump(x, whip = 0) {
    const dx = x - this.x;
    this.x = x;
    [...this.scarf, ...this.tail].forEach((c) => {
      c.moveBy(dx - whip * 0.001);
      c.p.forEach((q, i) => q && (q.vx = -whip * (i / c.p.length)));
    });
  }

  /** Work out his joints for this pose, and let his clothes catch up. */
  step(pose, dt, t) {
    const x = this.x;
    const hip = [x + pose.hip[0], pose.hip[1]];
    const up = -Math.PI / 2 + pose.lean;
    const chest = add(hip, up, 19);
    const neck = add(hip, up, 29);
    const head = add(neck, up + pose.nod * 0.6, 9.5);
    const shoulder = add(hip, up, 25.5);
    const near = joint(add(hip, 0, 1.5), ankle(x, pose.near), THIGH, SHIN, -1);
    const far = joint(add(hip, 0, -1.5), ankle(x, pose.far), THIGH, SHIN, -1);
    // the ruler hangs at his far hip, its grip in front of him
    const mouth = add(add(hip, up, 5), up + Math.PI / 2, 6.5);
    const s = pose.sheath;
    const grip = add(mouth, s + Math.PI, 3.5 + pose.out * BLADE * (1 - pose.free));
    let hand = [shoulder[0] + pose.hand[0], shoulder[1] + pose.hand[1]];
    if (pose.hold > 0 && pose.free < 1) hand = [mix(hand[0], grip[0], pose.hold * (1 - pose.free)), mix(hand[1], grip[1], pose.hold * (1 - pose.free))];
    const arm = joint(shoulder, hand, UPPER, FORE, 1);
    const sFar = add(shoulder, up + Math.PI / 2, 2.5);
    const other = joint(sFar, [mix(sFar[0] + pose.other[0], mouth[0] - 2, 0.7), mix(sFar[1] + pose.other[1], mouth[1] + 2, 0.7)], UPPER, FORE, 1);
    this.j = { hip, up, chest, neck, head, shoulder, near, far, mouth, grip, arm, other, pose };
    this.scarf[0].step(add(neck, up + Math.PI, 1.5), dt, t, 1);
    this.scarf[1].step(add(neck, up + Math.PI, 0.5), dt, t + 1.3, 1);
    this.tail[0].step(add(hip, up - Math.PI / 2, 6), dt, t, 1);
    this.tail[1].step(add(hip, up - Math.PI / 2, 1), dt, t + 0.7, 1);
  }

  draw(g) {
    const { ink, paper, red, deep } = this.c;
    const J = this.j;
    const { hip, up, neck, head, shoulder, pose } = J;
    const right = up + Math.PI / 2;
    const at = (o, along, across) => add(add(o, up, along), right, across);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    // every shape has a hair of paper round it, so ink on ink still reads (like a woodcut)
    const shape = (draw, fill, edge = paper, w = 1.1) => {
      g.beginPath();
      draw();
      g.strokeStyle = edge;
      g.lineWidth = w;
      g.stroke();
      g.fillStyle = fill;
      g.fill();
    };
    const limb = (a, m, b, w0, w1, w2) => {
      const n1 = Math.atan2(m[1] - a[1], m[0] - a[0]) + Math.PI / 2;
      const n2 = Math.atan2(b[1] - m[1], b[0] - m[0]) + Math.PI / 2;
      const nm = Math.atan2(Math.sin(n1) + Math.sin(n2), Math.cos(n1) + Math.cos(n2));
      const L = [add(a, n1, w0), add(m, nm, w1), add(b, n2, w2)];
      const R = [add(b, n2, -w2), add(m, nm, -w1), add(a, n1, -w0)];
      g.moveTo(...L[0]);
      g.quadraticCurveTo(...add(mid(a, m), n1, (w0 + w1) * 0.54), ...L[1]);
      g.quadraticCurveTo(...add(mid(m, b), n2, (w1 + w2) * 0.54), ...L[2]);
      g.lineTo(...R[0]);
      g.quadraticCurveTo(...add(mid(m, b), n2, -(w1 + w2) * 0.56), ...R[1]);
      g.quadraticCurveTo(...add(mid(a, m), n1, -(w0 + w1) * 0.52), ...R[2]);
      g.closePath();
    };
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const boot = (leg, foot) => {
      const [ax, ay] = leg.end;
      const a = foot[2];
      const f = (u, v) => [ax + u * Math.cos(a) - v * Math.sin(a), ay + u * Math.sin(a) + v * Math.cos(a)];
      shape(() => {
        g.moveTo(...f(-3.4, -7));
        g.lineTo(...f(3, -7));
        g.quadraticCurveTo(...f(3.4, -1.6), ...f(7.4, 0.2));
        g.quadraticCurveTo(...f(10.6, 1.4), ...f(10.4, 4));
        g.lineTo(...f(-4, 4));
        g.quadraticCurveTo(...f(-4.6, 0), ...f(-3.4, -7));
        g.closePath();
      }, ink);
    };
    const leg = (l, foot) => {
      shape(() => limb(l === J.near ? add(hip, 0, 1.5) : add(hip, 0, -1.5), l.mid, l.end, 6.6, 4.7, 3.3), ink);
      boot(l, foot);
    };
    const ribbon = (cloth, w, fill) => {
      const p = cloth.p.map((q) => [q.x, q.y]);
      const L = [];
      const R = [];
      p.forEach((q, i) => {
        const a = p[Math.max(0, i - 1)];
        const b = p[Math.min(p.length - 1, i + 1)];
        const n = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
        const k = i / (p.length - 1);
        const wide = w * (0.62 + 0.5 * k) * (1 + 0.16 * Math.sin(i * 1.3));
        L.push(add(q, n, wide));
        R.unshift(add(q, n, -wide));
      });
      g.beginPath();
      smooth(g, L);
      // a cut end, not a point
      const e = p[p.length - 1];
      const b = p[p.length - 2];
      g.lineTo(...add(e, Math.atan2(e[1] - b[1], e[0] - b[0]), -2.2));
      g.lineTo(...R[0]);
      for (let i = 1; i < R.length - 1; i++) g.quadraticCurveTo(...R[i], ...mid(R[i], R[i + 1]));
      g.lineTo(...R[R.length - 1]);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };

    // --- behind him
    ribbon(this.scarf[1], 2.6, deep);
    ribbon(this.scarf[0], 3.1, red);

    // the sheath, and what's still in it
    const tip = add(J.mouth, pose.sheath, 47);
    shape(() => {
      const n = pose.sheath + Math.PI / 2;
      g.moveTo(...add(J.mouth, n, 1.7));
      g.lineTo(...add(tip, n, 1.5));
      g.lineTo(...add(tip, n, -1.5));
      g.lineTo(...add(J.mouth, n, -1.7));
      g.closePath();
    }, ink);

    // the far arm and leg
    const sFar = add(shoulder, right, 2.5);
    shape(() => limb(sFar, J.other.mid, J.other.end, 4, 3.5, 3), ink);
    leg(J.far, pose.far);

    // coat tails, blown back from the waist
    const back = this.tail[0].p.map((q) => [q.x, q.y]);
    const inner = this.tail[1].p.map((q) => [q.x, q.y]);
    shape(() => {
      g.moveTo(...at(hip, 8, -6));
      smooth2(g, back);
      const e = inner[inner.length - 1];
      g.lineTo(...e);
      smooth2(g, [...inner].reverse());
      g.lineTo(...at(hip, 8, 5));
      g.closePath();
    }, ink);

    leg(J.near, pose.near);

    // the front of the coat lies along the nearer thigh, and stops above the knee
    const th = Math.atan2(J.near.mid[1] - hip[1], J.near.mid[0] - hip[0]);
    const hem = add(hip, th, 23);
    shape(() => {
      g.moveTo(...at(hip, 9, 6.4));
      g.quadraticCurveTo(...add(add(hip, th, 10), th - Math.PI / 2, 9.6), ...add(hem, th - Math.PI / 2, 7.4));
      g.lineTo(...add(add(hem, th, 3.4), th + Math.PI / 2, 5.6));
      g.quadraticCurveTo(...add(add(hip, th, 9), th + Math.PI / 2, 9), ...at(hip, 7, -6.6));
      g.closePath();
    }, ink);

    // the body of the coat
    shape(() => {
      g.moveTo(...at(hip, 29, -3.4));
      g.quadraticCurveTo(...at(hip, 27, -7.6), ...at(hip, 21, -7.8));
      g.quadraticCurveTo(...at(hip, 12, -6.6), ...at(hip, 4, -6.8));
      g.lineTo(...at(hip, 3, 6.8));
      g.quadraticCurveTo(...at(hip, 12, 6.6), ...at(hip, 20, 8.2));
      g.quadraticCurveTo(...at(hip, 26, 7.6), ...at(hip, 29, 3.6));
      g.closePath();
    }, ink);
    // a belt, a lapel and two buttons, cut into the ink
    g.strokeStyle = paper;
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(...at(hip, 7.6, -6.4));
    g.lineTo(...at(hip, 7.2, 6.6));
    g.moveTo(...at(hip, 5, -6.5));
    g.lineTo(...at(hip, 4.6, 6.7));
    g.moveTo(...at(hip, 27, 5.4));
    g.quadraticCurveTo(...at(hip, 19, 2.2), ...at(hip, 8, 3.4));
    g.stroke();
    g.fillStyle = paper;
    for (const b of [19, 13.5]) {
      g.beginPath();
      g.arc(...at(hip, b, 5.2), 0.62, 0, TAU);
      g.fill();
    }

    this.head(g, head, up + pose.nod + Math.PI / 2);

    // the scarf, wound round his neck
    shape(() => {
      const n = (a, b) => at(neck, a, b);
      g.moveTo(...n(-2.6, -6));
      g.quadraticCurveTo(...n(-5, 2), ...n(-1.6, 6.8));
      g.quadraticCurveTo(...n(2.8, 7.4), ...n(3.4, 4.4));
      g.quadraticCurveTo(...n(1.6, 0), ...n(4, -4.6));
      g.quadraticCurveTo(...n(1.4, -7.2), ...n(-2.6, -6));
      g.closePath();
    }, red);
    g.strokeStyle = deep;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(...at(neck, 0.6, -5.6));
    g.quadraticCurveTo(...at(neck, -1.8, 1), ...at(neck, 0.8, 6.2));
    g.stroke();

    // the ruler: grip in front, blade where it's out
    const held = J.arm.end;
    const free = pose.free > 0.5;
    const a = free ? pose.blade : pose.sheath;
    const root = free ? held : J.grip;
    const len = free ? BLADE : Math.max(0, pose.out * BLADE);
    if (len > 1) this.ruler(g, add(root, a, 2.4), a, len, free);
    const gp = free ? [add(held, a, 3), add(held, a + Math.PI, 7)] : [J.mouth, add(J.grip, pose.sheath + Math.PI, 7.5)];
    if (!free && pose.out > 0.02) gp[0] = add(J.grip, pose.sheath, 2.4);
    g.beginPath();
    g.moveTo(...gp[0]);
    g.lineTo(...gp[1]);
    g.strokeStyle = paper;
    g.lineWidth = 4.2;
    g.stroke();
    g.strokeStyle = deep;
    g.lineWidth = 2.9;
    g.stroke();

    // the nearer arm, over everything
    shape(() => limb(shoulder, J.arm.mid, J.arm.end, 4.7, 3.9, 3.1), ink);
    const wrist = Math.atan2(J.arm.end[1] - J.arm.mid[1], J.arm.end[0] - J.arm.mid[0]);
    shape(() => g.ellipse(...add(J.arm.end, wrist, 1.6), 3, 2.5, wrist, 0, TAU), paper, ink, 1.1);
  }

  /** A type ruler: a straight steel edge, marked off in picas, cut to a point. */
  ruler(g, p, a, len, whole) {
    const { ink, paper } = this.c;
    const f = (u, v) => [p[0] + u * Math.cos(a) - v * Math.sin(a), p[1] + u * Math.sin(a) + v * Math.cos(a)];
    g.beginPath();
    g.moveTo(...f(0, -1.5));
    g.lineTo(...f(whole ? len - 5 : len, -1.5));
    g.lineTo(...f(len, 1.5));
    g.lineTo(...f(0, 1.5));
    g.closePath();
    g.strokeStyle = ink;
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = paper;
    g.fill();
    g.beginPath();
    for (let i = 1, u = 3; u < len - 6; i++, u += 2.6) {
      g.moveTo(...f(u, -1.4));
      g.lineTo(...f(u, i % 4 === 0 ? 0.5 : -0.5));
    }
    g.lineWidth = 0.45;
    g.stroke();
  }

  head(g, o, a) {
    const { ink, paper, red } = this.c;
    g.save();
    g.translate(...o);
    g.rotate(a);
    // hair at the back
    const lock = (pts) => {
      g.beginPath();
      g.moveTo(...pts[0]);
      for (let i = 1; i < pts.length; i += 2) g.quadraticCurveTo(...pts[i], ...pts[i + 1]);
      g.closePath();
      g.fillStyle = ink;
      g.fill();
    };
    lock([[-1, -8], [-9.5, -7], [-10.2, 1], [-10.6, 4.4], [-13, 6.4], [-9.6, 6.2], [-8.4, 6], [-9, 8.6], [-10.6, 10], [-6.6, 9.4], [-4.4, 6.4], [-1, 6], [1, 2]]);
    // the face, in profile
    g.beginPath();
    g.moveTo(-3.2, -6);
    g.lineTo(6.3, -6);
    g.quadraticCurveTo(7.1, -3.4, 6.7, -1.6);
    g.quadraticCurveTo(7.4, -0.2, 8.7, 1);
    g.quadraticCurveTo(8.5, 1.9, 7.1, 1.9);
    g.quadraticCurveTo(7.3, 3, 6.7, 3.5);
    g.quadraticCurveTo(7, 5.6, 5, 6.7);
    g.quadraticCurveTo(1.4, 6.8, -2, 3.6);
    g.closePath();
    g.fillStyle = paper;
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 0.95;
    g.stroke();
    // the eye: a heavy lash, a sliver of red
    g.beginPath();
    g.ellipse(4.6, -0.6, 0.95, 1.9, 0.06, 0, TAU);
    g.fillStyle = red;
    g.fill();
    g.beginPath();
    g.ellipse(4.8, -0.5, 0.48, 1.25, 0.06, 0, TAU);
    g.fillStyle = ink;
    g.fill();
    g.beginPath();
    g.moveTo(1.9, -1.6);
    g.quadraticCurveTo(3.6, -3.2, 6, -2.5);
    g.lineWidth = 1.25;
    g.stroke();
    g.beginPath();
    g.moveTo(5.2, 4.1);
    g.lineTo(6.6, 3.8);
    g.lineWidth = 0.6;
    g.stroke();
    // hair in front of the ear and over the brow
    lock([[-6, -7], [-6.4, 0], [-3, 5.4], [-1.8, 2.6], [-1.5, 1], [-0.6, 2.4], [0.9, 3.2], [0.7, -0.6], [1.6, -3.6], [2.8, -2.4], [4.2, -2], [4, -4], [4.6, -5.2], [5.6, -4], [7.3, -3.4], [7.4, -5.6], [6.4, -7.4]]);
    // the hat: yesterday's paper, folded like a boat
    g.beginPath();
    g.moveTo(-9, -6.6);
    g.lineTo(-1.4, -18.4);
    g.lineTo(8.4, -6.2);
    g.closePath();
    g.fillStyle = paper;
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 1.05;
    g.stroke();
    g.beginPath();
    g.moveTo(-12.6, -9.6);
    g.quadraticCurveTo(-1, -5.2, 11.8, -8.8);
    g.lineTo(9.8, -4.4);
    g.quadraticCurveTo(-1, -1.6, -10.4, -4.9);
    g.closePath();
    g.fill();
    g.stroke();
    // its print: a headline and a few lines of copy
    g.beginPath();
    g.moveTo(-7.6, -5.9);
    g.quadraticCurveTo(-1, -4, 6.8, -5.4);
    g.lineWidth = 1.15;
    g.stroke();
    g.beginPath();
    g.moveTo(-4, -11);
    g.lineTo(2.2, -11);
    g.moveTo(-2.9, -13);
    g.lineTo(0.9, -13);
    g.moveTo(-5, -9);
    g.lineTo(-0.4, -9);
    g.lineWidth = 0.55;
    g.stroke();
    g.restore();
  }
}

/** On from where the path is, through these points. */
function smooth2(g, pts) {
  g.lineTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    const m = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    g.quadraticCurveTo(...pts[i], ...m);
  }
  g.lineTo(...pts[pts.length - 1]);
}
