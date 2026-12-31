/**
 * The duck: how it's drawn, and how it goes.
 *
 * The drawing is by hand, one pen, as few lines as will do. A duck with a bit too much neck, a
 * dot for an eye and a yellow beak, and that's all of it (Tejal: minimal, a funny shape, nothing
 * weird; it had big eyes and hair for an evening, and he was right). It has a hat for one thing
 * only, and that's walking backwards.
 *
 * How it goes is below the drawing: a pose, a few moves that say what the pose is at any moment,
 * and `rig`, which puts a pose on the drawing. None of it knows about the page (Duck.jsx does).
 */
export const DUCK = `<svg viewBox="0 0 90 108" aria-hidden="true">
  <g class="dk-b"><path class="dk-leg dk-shank" d="M47 88.500C47.200 94 47 98 47.300 102.200"/><path class="dk-leg dk-foot" d="M47.300 102.200C49.500 101.500 51.700 101.700 54 101.500"/></g>
  <g class="dk-a"><path class="dk-leg dk-shank" d="M33.500 88.500C33.300 94 33.700 98 33.300 102.500"/><path class="dk-leg dk-foot" d="M33.300 102.500C35.600 101.800 37.800 102.100 40 101.900"/></g>
  <g class="dk-all">
    <path class="dk-line dk-body" d="M66 18C65.300 10 57.500 5.800 51 8.800C44.300 12.200 45 20 46.300 28C48 38.500 49.300 49 46 56C43.300 61.400 37 61.900 30.500 61C22.500 59.900 15.700 57.300 8 52.200C5.600 70 16.300 90.300 39 91.200C60.500 91.900 70.200 78 67.600 65C65.500 55 62.200 42 63.900 26.500"/>
    <path class="dk-line dk-wing" d="M25.500 71C30.500 79 42 79.600 48 71.500"/>
    <path class="dk-line dk-beak dk-beak--low" d="M64 24C69.500 26.300 76 26.500 81 24.800C79.500 29 70.500 30.200 64 27.300Z"/>
    <path class="dk-line dk-beak" d="M65.500 16.800C69.500 15.400 73.500 18.200 79 18.600C83.800 18.900 86.300 20.600 85 22.900C83.300 25.700 75.500 26.500 63.900 25.200C63.300 22 64 19 65.500 16.800Z"/>
    <circle class="dk-eye" cx="56" cy="17.300" r="2.500"/>
    <g class="dk-hat" opacity="0">
      <path class="dk-hat-edge" d="M38.500 6.800C43.500 10.700 50 11.200 56 10.900C62.500 11.200 69 12.600 75.500 10.600M47 9C46.600 1.500 47.300 -6 50.500 -7.600C53 -8.700 54.600 -5.900 56.600 -5.800C58.700 -5.900 60.600 -8.300 63 -7C66 -5 66.300 2.500 66.300 9.800Z"/>
      <path class="dk-hat-top" d="M47 9C46.600 1.500 47.300 -6 50.500 -7.600C53 -8.700 54.600 -5.900 56.600 -5.800C58.700 -5.900 60.600 -8.300 63 -7C66 -5 66.300 2.500 66.300 9.800Z"/>
      <path class="dk-hat-band" d="M47.600 4.600C53 6.300 60 6.500 65.700 5.400"/>
      <path class="dk-hat-brim" d="M38.500 6.800C43.500 10.700 50 11.200 56 10.900C62.500 11.200 69 12.600 75.500 10.600"/>
    </g>
  </g>
</svg>`;

/** The key everybody knows: down, and round to the left. */
export const ENTER = '<svg viewBox="0 0 26 22" aria-hidden="true"><path d="M21.500 3.500C22.300 7 22 10 21.300 12.800C15.500 13.600 10 13.300 4.300 13.600M9.800 7.500C7.600 9.200 5.800 11.300 4 13.600C6 15.300 8 17.200 9.600 19.300"/></svg>';

/**
 * A pose. `x`: px from the left of the window. `way`: 1 facing right, -1 left, and between the two
 * on its way round. `lift`: px off the ground. `sink`: how far the body's down over its legs, and
 * `lean`, forwards, in degrees. `hat`: 0 off, 1 on. `a` and `b` are the feet: how far forward, how
 * far up, and how far the heel's off the ground (degrees, on its toes). Those are in the
 * drawing's own units, 90 to a duck. It stands with its legs apart and walks with them closer
 * (`hips`: 1 is walking), or every other step would look like a stumble.
 */
const FLAT = [0, 0, 0];
const IN = { a: 4.2, b: -4.2 }; // how much closer
export const STILL = { x: 0, way: 1, lift: 0, sink: 0, lean: 0, hat: 0, hips: 0, a: FLAT, b: FLAT };

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (s) => s * s * (3 - 2 * s);
const mix = (a, b, s) => a + (b - a) * s;
const { PI, sin, cos, sign } = Math;
/** Through a list of [when, what], gently. */
const track = (stops) => (s) => {
  let i = 1;
  while (i < stops.length - 1 && s > stops[i][0]) i++;
  const [[t0, a], [t1, b]] = [stops[i - 1], stops[i]];
  return mix(a, b, ease(clamp((s - t0) / (t1 - t0))));
};

/*
 * A move: { ms, at(t) → what of the pose it changes }. One that can't be dropped half way
 * (there's a foot in the air) has `cut(t)`, which has it end as soon as it can, and `end`,
 * which is where that'll be.
 */

/**
 * From here to there on foot, worked out from the footprints: a foot that's down stays where it
 * was put, the other one passes it, and the body's always half way between the two. The first
 * step's a short one and the last brings the feet together, so it starts and stops by itself.
 * `slide`: the moonwalk. It's going the way it isn't facing; the flat foot does the sliding, the
 * one that's staying is up on its toes, and nothing bobs, which is all there is to it.
 */
export function walk({ x: from, way }, { to, size, slide = false }) {
  const stride = size * (slide ? 0.17 : 0.14);
  const each = slide ? 560 : 430;
  const dir = sign(to - from) || 1;
  const heel = slide ? 46 : 26;
  let n = Math.max(1, Math.round(Math.abs(to - from) / stride));
  const steps = n;
  const foot = (i) => (i % 2 ? 'a' : 'b'); // the one that goes on step i
  const close = (i) => (i < 0 || i >= steps - 1 ? 0 : IN[foot(i)]); // and how far in it comes down
  const print = (i) => from + dir * stride * clamp(i, 0, n);
  const mid = (i) => (print(i) + print(i - 1)) / 2;
  const pace = (i) => (i < 1 || i > n ? 0 : (mid(i + 1) - mid(i - 1)) / 2);
  return {
    get ms() {
      return (n + 1) * each;
    },
    get end() {
      return print(n);
    },
    cut(t) {
      n = Math.min(n, Math.floor(t / each) + 1);
    },
    at(t) {
      const i = Math.min(n, Math.floor(t / each));
      const s = clamp(t / each - i);
      const [first, last] = [i === 0, i === n];
      // (a curve through the middles that arrives at each with the speed it'll leave at)
      const x = mix(mid(i), mid(i + 1), ease(s)) + s * (1 - s) * ((1 - s) * pace(i) - s * pace(i + 1));
      const on = (at, inwards, up, h) => [((at - x) / size) * 90 * sign(way) + inwards, up, h];
      const go = slide ? ease(clamp((s - 0.08) / 0.92)) : ease(s);
      const swing = sin(PI * s);
      const down = on(print(i), close(i - 1), 0, last ? 0 : heel * ease(clamp(slide ? s / 0.24 : (s - 0.6) / 0.4)));
      const moving = on(
        mix(print(i - 1), print(i + 1), go),
        mix(close(i - 2), close(i), go),
        slide ? 0 : 3.8 * swing,
        slide ? (first ? 0 : heel * (1 - ease(clamp(s / 0.24)))) : track([[0, first ? 0 : heel], [0.6, -12], [1, 0]])(s)
      );
      const some = first || last ? 0.5 : 1;
      return {
        x,
        lift: 0,
        sink: slide ? 0 : -1.6 * swing * some,
        lean: slide ? 5 * (first ? ease(s) : last ? 1 - ease(s) : 1) : (i % 2 ? 2.4 : -2.4) * swing * some,
        hips: first ? ease(s) : last ? 1 - ease(s) : 1,
        [foot(i)]: moving,
        [foot(i + 1)]: down,
      };
    },
  };
}

const CROUCH = track([[0, 0], [0.2, 3.6], [0.32, -1], [0.7, -1], [0.82, 3.2], [1, 0]]);
/** A small one. `by`: px along. `turn`: and it comes down facing the other way. */
export function hop({ x, way }, { by = 0, size, turn = false }) {
  return {
    ms: 620,
    end: x + by,
    cut() {},
    at(t) {
      const s = clamp(t / 620);
      const air = clamp((s - 0.27) / 0.45);
      const foot = [0, 0, 30 * sin(PI * air)];
      return { x: x + by * air, way: turn ? way * cos(PI * air) : way, lift: size * (turn ? 0.07 : 0.11) * 4 * air * (1 - air), sink: CROUCH(s), lean: 0, a: foot, b: foot };
    },
  };
}

/** On the spot, a few of them, each a bit lower than the last: pleased about something. */
export function hops({ x, way }, { n = 3, size }) {
  const each = 330;
  let last = n;
  return {
    get ms() {
      return last * each;
    },
    end: x,
    cut(t) {
      last = Math.min(last, Math.floor(t / each) + 1);
    },
    at(t) {
      const i = Math.min(last - 1, Math.floor(t / each));
      const s = clamp(t / each - i);
      const air = clamp((s - 0.16) / 0.7);
      const high = 1 - i * 0.2;
      const foot = [0, 0, 26 * sin(PI * air)];
      // down on its knees as it lands, and up off them into the next: one dip, not two
      const [up, down] = [i ? (s + 0.14) / 0.3 : s / 0.16, i < last - 1 ? (s - 0.86) / 0.3 : (s - 0.86) / 0.14];
      const knees = s < 0.16 ? up : s > 0.86 ? down : 0;
      return { x, way, lift: size * 0.34 * high * air * (1 - air), sink: 3 * high * sin(PI * clamp(knees)), lean: (i % 2 ? -3 : 3) * sin(PI * air), a: foot, b: foot };
    },
  };
}
/** Its tail end goes from side to side, quick and small, the way they do out of the water. */
export const wag = () => ({ ms: 1050, at: (t) => ({ lean: -4 * sin(PI * clamp(t / 1050)) + 3.4 * sin(t / 27) * sin(PI * clamp(t / 1050)), sink: 1.6 * sin(PI * clamp(t / 1050)) }) });

const over = (ms, key, stops) => {
  const at = track(stops);
  return () => ({ ms, at: (t) => ({ [key]: at(t / ms) }) });
};
/** Something on the ground: all of it goes over, on legs that stay put, and up again. */
export const dip = over(2300, 'lean', [[0, 0], [0.12, -7], [0.36, 64], [0.45, 54], [0.55, 64], [0.68, 64], [0.9, -5], [1, 0]]);
/** It's had a thought. It's gone. */
export const hm = over(1900, 'lean', [[0, 0], [0.2, -10], [0.78, -10], [1, 0]]);
/** Down it goes, feet in. */
export const sit = over(900, 'sink', [[0, 0], [1, 11]]);

const LANDS = track([[0, 0], [0.62, 0], [0.74, 1.8], [0.9, 0], [1, 0]]);
/** The hat comes down onto it, and there's a moment to get used to it. */
export const wear = () => ({ ms: 1150, at: (t) => ({ hat: ease(clamp(t / 760)), sink: LANDS(t / 1150) }) });

/** From however it is to standing there, hat off. Everything ends with this. */
export function settle(p) {
  if (![p.hat, p.lift, p.sink, p.lean, p.hips, ...p.a, ...p.b].some((v) => Math.abs(v) > 0.01)) return null;
  const ms = p.hat ? 760 : 340;
  const was = { ...p };
  const to = sign(p.way) || 1;
  return {
    ms,
    end: p.x,
    cut() {},
    at(t) {
      const s = ease(clamp(t / ms));
      const foot = (f) => f.map((v) => mix(v, 0, s));
      return { way: mix(was.way, to, s), lift: mix(was.lift, 0, s), sink: mix(was.sink, 0, s), lean: mix(was.lean, 0, s), hat: mix(was.hat, 0, s), hips: mix(was.hips, 0, s), a: foot(was.a), b: foot(was.b) };
    },
  };
}

const SHANK = { a: 14, b: 13.7 }; // hip to ankle
const FOOT = 6.7; // ankle to toe
/** Puts a pose on the drawing: transforms, and nothing else. */
export function rig(duck) {
  const part = (c) => duck.querySelector(c);
  const [art, all, hat] = ['svg', '.dk-all', '.dk-hat'].map(part);
  const legs = ['a', 'b'].map((k) => [k, part(`.dk-${k} .dk-shank`), part(`.dk-${k} .dk-foot`)]);
  let hatted = 0;
  return (p) => {
    duck.style.transform = `translateX(${p.x.toFixed(2)}px)`;
    art.style.transform = `translateY(${(-p.lift).toFixed(2)}px) scaleX(${p.way.toFixed(3)})`;
    all.style.transform = `translateY(${p.sink.toFixed(2)}px) rotate(${p.lean.toFixed(2)}deg)`;
    for (const [k, shank, foot] of legs) {
      const [on, up, heel] = p[k];
      const r = (heel * PI) / 180;
      // (it turns on its toe, so the ankle goes up and over, and the leg goes to wherever that is)
      const x = on + FOOT * (1 - cos(r));
      const y = -up - FOOT * sin(Math.max(0, r));
      const hip = IN[k] * p.hips;
      shank.style.transform = `matrix(1, 0, ${((x - hip) / SHANK[k]).toFixed(4)}, ${(1 + y / SHANK[k]).toFixed(4)}, ${hip.toFixed(2)}, 0)`;
      foot.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${heel.toFixed(1)}deg)`;
    }
    if (p.hat === hatted) return;
    hatted = p.hat;
    const up = 1 - p.hat;
    hat.style.opacity = clamp(p.hat * 2.4).toFixed(3);
    hat.style.transform = `translate(${(sin(up * 5) * 5).toFixed(2)}px, ${(-34 * up).toFixed(2)}px) rotate(${(-26 * up * cos(up * 4)).toFixed(2)}deg)`;
  };
}
