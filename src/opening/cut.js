import { gsap } from 'gsap';
import { cssOf, token } from './colours';
import { Kern, POSES, between, walking } from './kern';
import { HOME, letterpress } from './letterpress';

/**
 * The cut. Kern walks up to the name, stops, and for a moment nothing moves.
 * Then he's on the other side of it. The name still stands. He puts the ruler
 * away, and on the click the ten letters come apart along one line into twenty
 * halves, drift like something poured, and run back into each other as they
 * settle where they belong (src/opening/letterpress.js).
 *
 * performCut({ home, from, headroom, … }) → { skip(), stop(), opened() }, or null if
 * it can't run. `home` are the masthead's letters; `from`, the same letters where he
 * finds them, if that's somewhere else. `headroom` is what the top of the window has
 * over it, in px (the menu). onOpen: they've come apart. onHome: whole again, at
 * home. onEnd: and he's left.
 */
const HOLD = { ready: 0.24, coil: 0.3, still: 0.32, hang: 0.34, swing: 0.13, sheathe: 0.32 };
const FLASH = 0.066; // s: the one printed-in-reverse frame as he goes through

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  both: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
};
const chance = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

export function performCut({ home, from = null, headroom = 0, onStrike, onOpen, onHome, onEnd }) {
  const type = letterpress(home, from);
  if (!type) return null;
  const letters = [...home, ...(from || [])];
  const ink = cssOf(token('--ink'));
  const paper = cssOf(token('--paper'));
  const day = { ink, paper, red: cssOf(token('--red')), deep: cssOf(token('--red-deep')) };
  const night = { ...day, ink: paper, paper: ink };

  // the stage: a dark sheet for the one reversed frame, the letters, then Kern
  const stage = document.createElement('div');
  stage.className = 'cut-stage';
  stage.setAttribute('aria-hidden', 'true');
  const dark = document.createElement('div');
  dark.className = 'cut-dark';
  const canvas = document.createElement('canvas');
  stage.append(dark, type.canvas, canvas);
  type.canvas.style.visibility = 'hidden';
  document.body.append(stage);

  const W = window.innerWidth;
  const ground = type.base + type.cap * 0.3;
  // px to one of his units; never so tall his hat's off the top (`headroom`: what's up there)
  const s = Math.min(clamp((type.cap * 3.1) / 100, 1.2, 3.4), (ground - headroom) / 110);
  const above = 128 * s;
  const H = above + 16 * s;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  Object.assign(canvas.style, { position: 'absolute', left: '0', top: `${ground - above}px`, width: `${W}px`, height: `${H}px` });
  const g = canvas.getContext('2d');

  // where he comes in, stops, and ends up, in his own units
  const enter = -34;
  const stop = Math.max(36, type.left / s - 27);
  // past the name, with room for the ruler if there is any
  const end = Math.min(W / s - 34, Math.max(type.right / s + 4, Math.min(type.right / s + 27, W / s - 82)));
  const speed = Math.max(104, (stop - enter) / 1.35);
  const walk = (stop - enter) / speed;
  const T = {};
  T.ready = walk;
  T.coil = T.ready + HOLD.ready;
  T.still = T.coil + HOLD.coil;
  T.strike = T.still + HOLD.still;
  T.swing = T.strike + FLASH + HOLD.hang;
  T.sheathe = T.swing + HOLD.swing;
  T.click = T.sheathe + HOLD.sheathe;
  T.tip = T.click + 0.34;
  T.leave = T.tip + 0.62;
  T.whole = T.click + HOME;
  T.gone = T.leave + (W / s + 50 - end) / 118;

  const kern = new Kern(day);
  kern.x = enter;
  const drops = Array.from({ length: 22 }, (_, i) => {
    const u = (i + chance(i)) / 22;
    const x = type.left + (type.right - type.left) * u;
    return { x, y: type.line.y + type.line.slope * (x - type.line.x), vx: 30 + 150 * chance(i + 7), vy: -60 - 230 * chance(i + 19), r: s * (0.5 + 1.1 * chance(i + 31)), at: u * 0.13 };
  });

  type.draw(-1); // once unseen, so nothing's left to set up when he strikes

  let t = 0;
  let through = false;
  let open = false;
  let done = false;
  let stopped = false;

  /** What he's doing at `t`. */
  function acting() {
    if (t < T.ready) return walking(t * speed);
    const last = walking(walk * speed);
    if (t < T.coil) return between(last, POSES.ready, ease.both(clamp((t - T.ready) / HOLD.ready)));
    if (t < T.strike) return between(POSES.ready, POSES.coil, ease.out(clamp((t - T.coil) / HOLD.coil)));
    if (t < T.swing) return between(POSES.through, POSES.hang, ease.both(clamp((t - T.strike - FLASH) / HOLD.hang)));
    const loaded = { ...POSES.home, out: 0.36 };
    if (t < T.sheathe) {
      // round and back to the mouth of the sheath, quicker than it can be followed
      const u = ease.both((t - T.swing) / HOLD.swing);
      return { ...between(POSES.hang, loaded, u), out: 0.36, free: u < 0.6 ? 1 : 0, blade: 0.42 - u * 2.2 };
    }
    // slowly, slowly, then home
    if (t < T.click) return { ...loaded, out: 0.36 * (1 - ease.in(clamp((t - T.sheathe) / HOLD.sheathe)) * 0.8 - 0.2 * clamp((t - T.sheathe) / HOLD.sheathe)) };
    if (t < T.tip) return POSES.home;
    if (t < T.leave) {
      const u = (t - T.tip) / 0.62;
      return u < 0.45 ? between(POSES.home, POSES.tip, ease.both(u / 0.45)) : between(POSES.tip, walking(0), ease.both((u - 0.45) / 0.55));
    }
    return walking((t - T.leave) * 118);
  }

  /** The brush stroke he leaves getting from one side to the other. */
  function streak(age) {
    const life = clamp(age / 0.2);
    if (life >= 1) return;
    const a = stop * s;
    const b = end * s;
    for (let i = 0; i < 26; i++) {
      const y = above - s * (5 + 72 * chance(i + 3));
      const head = b - (b - a) * 0.12 * chance(i + 50);
      const tail = a + (b - a) * clamp(ease.out(life) * (1.02 + 0.3 * chance(i + 80)) + 0.18 * chance(i + 60));
      if (tail >= head) continue;
      const w = s * (0.5 + 3.4 * chance(i + 20) ** 2) * (1 - life * 0.7);
      g.beginPath();
      g.moveTo(tail, y);
      g.quadraticCurveTo((tail + head) / 2, y - w, head, y - w * 0.5);
      g.lineTo(head, y + w * 0.5);
      g.quadraticCurveTo((tail + head) / 2, y + w, tail, y);
      g.fillStyle = i % 6 === 1 ? kern.c.red : kern.c.ink;
      g.fill();
    }
  }

  /** The line itself: across everything, then gone, end first. */
  function slash(age) {
    const life = clamp(age / 0.3);
    if (life >= 1) return;
    const x0 = Math.max(0, type.left - 90 * s * 0.6) + (type.right - type.left) * ease.in(life);
    const x1 = Math.min(W, type.right + 90 * s * 0.6);
    const y = (x) => type.line.y + type.line.slope * (x - type.line.x) - (ground - above);
    const w = s * 1.9 * (1 - life) ** 1.5;
    const m = x0 + (x1 - x0) * 0.62;
    g.beginPath();
    g.moveTo(x0, y(x0));
    g.quadraticCurveTo(m, y(m) - w * 2, x1, y(x1));
    g.quadraticCurveTo(m, y(m) + w * 2, x0, y(x0));
    g.fillStyle = kern.c.red;
    g.fill();
  }

  const tick = (time, ms) => {
    const dt = Math.min(0.034, ms / 1000);
    t += dt;
    if (!through && t >= T.strike) {
      through = true;
      onStrike?.();
      kern.jump(end, 420);
      type.canvas.style.visibility = 'visible';
      letters.forEach((l) => (l.style.opacity = '0'));
    }
    const flash = through && t < T.strike + FLASH;
    dark.style.opacity = flash ? 1 : 0;
    kern.c = flash ? night : day;
    if (t < T.ready) kern.x = enter + t * speed;
    else if (t < T.strike) kern.x = stop;
    else if (t > T.leave) kern.x = end + (t - T.leave) * 118;
    kern.step(acting(), dt, t);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (through) {
      streak(t - T.strike);
      slash(t - T.strike);
    }
    g.setTransform(dpr * s, 0, 0, dpr * s, 0, above * dpr);
    if (kern.x < W / s + 48) kern.draw(g);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = t - T.click;
    if (c > 0 && c < 1) {
      g.fillStyle = kern.c.red;
      for (const d of drops) {
        const a = c - d.at;
        if (a <= 0 || a > 0.75) continue;
        g.beginPath();
        g.arc(d.x + d.vx * a, d.y - (ground - above) + d.vy * a + 700 * a * a, d.r * (1 - a / 0.75), 0, Math.PI * 2);
        g.fill();
      }
    }
    if (through && !done) type.draw(c, { crack: clamp((t - T.strike) / 0.05), reversed: flash });
    if (!open && c >= 0) {
      open = true;
      onOpen?.(HOME);
    }
    if (!done && t >= T.whole) {
      done = true;
      letters.forEach((l) => (l.style.opacity = ''));
      type.canvas.style.visibility = 'hidden';
      onHome?.();
    }
    if (t > T.gone && done) stopNow();
  };

  function stopNow() {
    if (stopped) return;
    stopped = true;
    gsap.ticker.remove(tick);
    window.removeEventListener('resize', skip);
    letters.forEach((l) => (l.style.opacity = ''));
    type.drop();
    stage.remove();
    onEnd?.();
  }
  /** Enough: the name's whole again at once, and whoever was waiting hears about it. */
  function skip() {
    const tell = !done;
    done = true;
    stopNow();
    if (tell && !open) onOpen?.(0);
    if (tell) onHome?.();
  }
  window.addEventListener('resize', skip);
  gsap.ticker.add(tick);
  return { skip, stop: stopNow, opened: () => open };
}
