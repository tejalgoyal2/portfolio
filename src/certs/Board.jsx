import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { equationOf, settle, write } from './equations';
import { dotSize, fit, mixWash, paint, paintDust, pair, sprinkle, washOf } from './paint';
import { onLayout } from '../life/layout';
import { afterPrint } from '../life/idle';
import { prefs } from '../life/prefs';
import { Spring, clamp, damp, hash, lerp, smoothstep } from '../life/spring';

/**
 * The big drawing. It turns into whichever certificate is picked: the old
 * drawing goes to dust, the dust drifts into the shape of the new one, and the
 * new line is drawn through it. Its equation has one red number. Move across
 * the drawing and the number changes and the curve is worked out again, live;
 * leave and it settles back to the certificate's own value. Left alone, the
 * number swings out and back once by itself, so you can see that it can.
 *
 * While you look, a second canvas on top shows how it's made: the circles that
 * carry the pen, the hop from each dot to the next, a marble dropping onto the heap.
 * Some never hold still (`flows` in equations.js): those are worked out again every frame.
 *
 * Nothing here ever jumps. The number is on a spring and so is every speck of
 * dust, so a change of mind halfway just bends the way they're already going.
 */
const DRAW = 2.4; // the first drawing, start to finish
const TURN = 1.35; // one drawing into another
const DUST = 9000; // specks to a line
const EDGE = 0.86; // the number's gone as far as it goes a little before the edge
const STILL = 0.06; // and doesn't move for the very middle

export default function Board({ cert, eqRef }) {
  const base = useRef(null);
  const over = useRef(null);
  const api = useRef(null);

  useEffect(() => {
    const cv = base.current;
    const top = over.current;
    const g = cv.getContext('2d');
    const h = top.getContext('2d');
    const ink = getComputedStyle(cv).getPropertyValue('--ink') || '#222';
    const ghost = getComputedStyle(cv).getPropertyValue('--ink-soft') || '#555';
    let e = null; // the equation up now
    let now = null; // the curve on the canvas
    let dust = null; // or what's on the canvas on the way to it
    let wash = null; // its colours: now, where they came from, where they're going
    let washWas = null;
    let washTo = null;
    let hueT = 1;
    let drawn = 0; // how much of the first drawing is done
    const num = new Spring(0, 0.85, 1); // the red number, 0 to 1 of the way from lo to hi
    let p = 0;
    let made = NaN; // the value the drawing was worked out for
    let touching = false;
    let touched = false;
    let clock = 0;
    let shown = 0; // how much of the overlay is showing
    let seen = false;
    let k = 1;
    let thin = 0.95; // the line, in px. (Known, never asked for in a frame: the answer costs a layout)

    const make = (v, t = 0) => {
      const c = e.make(v, t);
      c.dots = c.brk[1] === 1 && c.n > 200;
      return c;
    };
    const label = (v) => eqRef.current?.querySelectorAll('.live').forEach((el) => (el.textContent = write(e, v)));
    const clear = (x) => x.clearRect(0, 0, x.canvas.width, x.canvas.height);
    const width = () => thin;
    const full = () => {
      clear(g);
      paint(g, now, wash, { k, width: width() });
    };
    const ease = (x) => x * x * (3 - 2 * x);
    const home = () => (e.p - e.lo) / (e.hi - e.lo);

    // the same strokes, sliding over
    const slide = (next) => {
      dust = { n: next.n, x: Float32Array.from(now.xy), v: new Float32Array(2 * next.n), to: next.xy, brk: next.brk, t: 0, long: 0.8, quick: true, goal: next, z: width() * k };
    };
    // let go of what's there and drift to `next`; quick for a nudge of the number, not a new drawing
    const drift = (next, quick) => {
      const from = dust?.brk ? sprinkle({ xy: dust.x, brk: dust.brk, n: dust.n }, DUST) : dust ? dust.x : now.dots ? now.xy : sprinkle(now, DUST);
      const z = (c) => (c.dots ? dotSize(c.n, k, cv.width) : 1.5 * width() * k);
      const d = pair(from, dust?.brk ? null : dust?.v, next.dots ? next.xy : sprinkle(next, DUST), !quick);
      d.t = 0;
      d.long = quick ? 0.8 : TURN;
      d.quick = quick;
      d.z0 = d.z = dust ? dust.z : z(now);
      d.z1 = z(next);
      // whichever line is showing is the one that fades
      const line = dust?.brk ? [{ xy: dust.x, brk: dust.brk, n: dust.n }, 1] : dust ? (dust.nextA > dust.wasA ? [dust.next, dust.nextA] : [dust.was, dust.wasA]) : now.dots ? [null, 0] : [now, 1];
      [d.was, d.wasA] = line;
      d.next = next.dots ? null : next;
      d.nextA = 0;
      d.dotA = dust && !dust.brk ? dust.dotA : now.dots ? 0.8 : 0;
      d.goal = next;
      dust = d;
    };
    const float = (dt) => {
      const d = dust;
      d.t += dt;
      const u = d.t / d.long;
      const steps = Math.max(1, Math.ceil(dt / 0.012));
      const s = dt / steps;
      const soft = d.quick ? 1 : smoothstep(0, 0.3, u); // sets off gently
      for (let i = 0; i < d.n; i++) {
        // they don't all go at once
        const w = d.quick ? 9 : (6 + 3.5 * ((i * 0.618034) % 1)) * lerp(0.35, 1, soft);
        for (let q = 2 * i; q < 2 * i + 2; q++) {
          for (let j = 0; j < steps; j++) {
            d.v[q] += (w * w * (d.to[q] - d.x[q]) - 2 * w * d.v[q]) * s;
            d.x[q] += d.v[q] * s;
          }
        }
      }
      d.z = lerp(d.z0, d.z1, smoothstep(0.1, 0.9, u));
      d.wasA = Math.max(0, d.wasA - dt / 0.22);
      d.nextA = d.next ? smoothstep(0.62, 0.95, u) : 0;
      d.dotA = d.next && u > 0.75 ? Math.min(d.dotA, 0.8 * (1 - smoothstep(0.75, 1, u))) : Math.min(0.8, d.dotA + dt / 0.12);
      if (u >= 1) {
        now = d.goal;
        dust = null;
        full();
      } else paintDust(g, d, wash, { k, width: width() });
    };

    const show = (cert) => {
      const first = !e;
      if (!first && drawn < 1) {
        // still on the very first drawing: carry on from as much of it as there is
        const n = Math.max(2, Math.floor(ease(drawn) * now.n));
        now = { ...now, xy: now.xy.subarray(0, 2 * n), brk: now.brk.subarray(0, n), n };
        if (clock > 0.15) drawn = 1;
      }
      e = equationOf(cert);
      made = e.p;
      p = e.p;
      num.snap(home());
      touched = touching = false;
      label(p);
      clock = 0;
      const next = make(p);
      washWas = wash;
      washTo = washOf(cert.hue, e.wash);
      hueT = first || drawn < 1 || prefs.reduced ? 1 : 0;
      if (hueT) wash = washTo;
      if (first || drawn < 1 || prefs.reduced) {
        now = next;
        dust = null;
        if (prefs.reduced) {
          drawn = 1;
          full();
        } else clear(g);
        return;
      }
      drift(next, false);
    };

    const size = () => {
      const changed = fit(cv);
      fit(top);
      thin = cv.clientWidth < 260 ? 0.7 : 0.95;
      k = cv.width / cv.clientWidth || 1;
      if (!changed || !now) return;
      if (drawn >= 1) full();
      else drawn = clock = 0;
    };

    // how it's made, over the top of it
    const at = (c, i) => {
      const S = top.width / 2;
      const R = S - 4 * k;
      return [S + c.xy[2 * i] * R, S + c.xy[2 * i + 1] * R];
    };
    const blob = (x, y, r) => {
      h.beginPath();
      h.arc(x, y, r * k, 0, 7);
      h.fill();
    };
    const life = () => {
      clear(h);
      if (shown < 0.02) return;
      h.strokeStyle = h.fillStyle = ink;
      h.lineWidth = 1.8 * k;
      h.lineJoin = h.lineCap = 'round';
      if (e.life === 'arms') {
        const arms = e.arms(p);
        const S = top.width / 2;
        const u = (S - 4 * k) / peak(arms);
        const a = clock * 0.22;
        let x = S;
        let y = S;
        h.lineWidth = 1 * k;
        for (const [r, f, ph = 0] of arms) {
          const nx = x + r * u * Math.cos(f * a + ph * Math.PI * 2);
          const ny = y - r * u * Math.sin(f * a + ph * Math.PI * 2);
          h.strokeStyle = ghost;
          h.globalAlpha = 0.35 * shown;
          h.beginPath();
          h.arc(x, y, Math.abs(r * u), 0, 7);
          h.stroke();
          h.globalAlpha = 0.9 * shown;
          h.beginPath();
          h.moveTo(x, y);
          h.lineTo(nx, ny);
          h.stroke();
          x = nx;
          y = ny;
        }
        h.globalAlpha = shown;
        blob(x, y, 4.5);
      } else if (e.life === 'hop') {
        const f = clock * 2.2;
        const i = Math.floor(f);
        const u = clamp((f - i) * 1.8);
        for (let j = 5; j >= 0; j--) {
          const q = i - j;
          if (q < 0) continue;
          const [ax, ay] = at(now, q % now.n);
          const [bx, by] = at(now, (q + 1) % now.n);
          const w = j ? 1 : u;
          h.globalAlpha = (1 - j / 6) * 0.9 * shown;
          h.beginPath();
          h.moveTo(ax, ay);
          h.lineTo(ax + (bx - ax) * w, ay + (by - ay) * w);
          h.stroke();
          if (!j) blob(ax + (bx - ax) * w, ay + (by - ay) * w, 4.5);
        }
      } else if (e.life === 'bob') {
        // a cork on it, going nowhere but up and down
        const S = top.width / 2;
        const R = S - 4 * k;
        const [x, y] = e.at(p, clock);
        h.globalAlpha = 0.45 * shown;
        h.lineWidth = 1 * k;
        h.setLineDash([3 * k, 5 * k]);
        h.beginPath();
        h.moveTo(S + x * R, S - 0.62 * p * R);
        h.lineTo(S + x * R, S + 0.62 * p * R);
        h.stroke();
        h.setLineDash([]);
        h.globalAlpha = shown;
        blob(S + x * R, S + y * R, 6);
      } else if (e.life === 'fall') {
        const S = top.width / 2;
        const R = S - 4 * k;
        h.globalAlpha = shown;
        for (let j = 0; j < 3; j++) {
          const f = clock * 0.62 + j / 3;
          const nth = Math.floor(f) * 3 + j;
          const u = f % 1;
          const x = clamp(e.land(p, hash(nth) * 0.98 + 0.01), -0.95, 0.95);
          const land = e.top(p, x);
          // left or right at every pin, and it ends up where it ends up
          const rows = 9;
          const at = Math.min(rows, u * 1.25 * rows);
          let sway = 0;
          for (let r = 0; r < Math.ceil(at); r++) sway += (hash(nth * 7 + r) - 0.5) * (r + 1 > at ? at - r : 1);
          let end = 0;
          for (let r = 0; r < rows; r++) end += hash(nth * 7 + r) - 0.5;
          const go = at / rows;
          blob(S + (x * go + (sway - end * go) * 0.07) * R, S + (-0.92 + (land + 0.92) * go * go) * R, 4);
        }
      } else if (e.life === 'trace') {
        const c = now.path || now;
        const i = Math.floor(clock * 110 * (e.slow || 1)) % c.n;
        let from = i;
        while (from > 0 && i - from < 90 && !c.brk[from]) from--;
        h.globalAlpha = shown;
        h.beginPath();
        for (let j = from; j <= i; j++) h[j === from ? 'moveTo' : 'lineTo'](...at(c, j));
        h.stroke();
        blob(...at(c, i), 4.5);
      }
      h.globalAlpha = 1;
    };
    // the furthest the pen gets from the middle, which is what the drawing is scaled by
    let peakFor = null;
    let peakIs = 1;
    const peak = (arms) => {
      const key = arms.join();
      if (key === peakFor) return peakIs;
      peakFor = key;
      peakIs = 0;
      for (let i = 0; i < 3000; i++) {
        const a = (i / 3000) * Math.PI * 2;
        let x = 0;
        let y = 0;
        for (const [r, f, ph = 0] of arms) {
          x += r * Math.cos(f * a + ph * Math.PI * 2);
          y += r * Math.sin(f * a + ph * Math.PI * 2);
        }
        peakIs = Math.max(peakIs, Math.hypot(x, y));
      }
      return peakIs;
    };

    const tick = (_, ms) => {
      if (!seen || !e || document.hidden) return;
      const dt = Math.min(0.05, ms / 1000);
      if (drawn < 1) {
        const was = drawn;
        clock += dt;
        drawn = clamp(clock / DRAW);
        paint(g, now, wash, { from: ease(was), to: ease(drawn), k, width: width() });
        if (drawn === 1) clock = 0;
        return;
      }
      if (hueT < 1) {
        hueT = Math.min(1, hueT + dt / TURN);
        wash = hueT < 1 ? mixWash(washWas, washTo, ease(hueT)) : washTo;
      }
      const turning = dust && !dust.quick;
      if (!prefs.reduced && !turning) clock += dt;

      // one swing out and back, a moment after it's drawn
      const u = clamp((clock - 1.6) / 7);
      const swing = touched || e.step || prefs.reduced ? 0 : Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI) * 0.42;
      if (!touched) num.target = home() + swing * (swing > 0 ? 1 - home() : home());
      if (prefs.reduced) num.snap(num.target);
      else num.step(dt);
      if (num.settled) num.snap(num.target);
      p = num.value === home() ? e.p : lerp(e.lo, e.hi, clamp(num.value));

      // whole steps wait for the last one to land; anything else is worked out every frame
      const v = dust ? made : settle(e, p, made);
      let moved = false;
      if (v !== made) {
        made = v;
        moved = true;
        label(v);
        const next = make(v);
        if (e.step && !prefs.reduced) (e.slide ? slide : drift)(next, true);
        else {
          now = next;
          full();
        }
      }
      if (dust) float(dt);
      if (prefs.reduced) return;
      if (e.flows && !dust) {
        now = make(v, clock);
        full();
      }
      const quiet = !dust && (!moved || !now.dots);
      shown = damp(shown, quiet ? 1 : 0, quiet ? 4 : 12, dt);
      if (!dust) life();
      else if (shown > 0.02) {
        // the drawing under it is on the move: just let it go
        top.style.opacity = shown;
      }
      if (!dust) top.style.opacity = 1;
    };

    const move = (ev) => {
      if (drawn < 1 || (dust && !dust.quick)) return;
      const r = top.getBoundingClientRect();
      const raw = clamp((ev.clientX - r.left) / r.width) * 2 - 1;
      const far = clamp((Math.abs(raw) - STILL) / (EDGE - STILL));
      touching = touched = true;
      // the middle is the certificate's own number; it goes gently at first, then further
      const go = 0.45 * far + 0.55 * far * far;
      num.target = raw < 0 ? home() * (1 - go) : home() + (1 - home()) * go;
    };
    const leave = () => {
      if (!touching) return;
      touching = false;
      num.target = home();
    };
    top.addEventListener('pointermove', move);
    top.addEventListener('pointerdown', move);
    for (const n of ['pointerleave', 'pointercancel']) top.addEventListener(n, leave);
    gsap.ticker.add(tick);
    size();
    const off = onLayout(size);
    const io = new IntersectionObserver(([x]) => (seen = x.isIntersecting), { rootMargin: '0px 0px -20% 0px' });
    const stop = afterPrint(() => io.observe(cv));
    api.current = show;
    return () => {
      off();
      stop();
      io.disconnect();
      gsap.ticker.remove(tick);
      top.removeEventListener('pointermove', move);
      top.removeEventListener('pointerdown', move);
      for (const n of ['pointerleave', 'pointercancel']) top.removeEventListener(n, leave);
    };
  }, [eqRef]);

  useEffect(() => api.current?.(cert), [cert]);

  return (
    <div className="board" aria-hidden="true">
      <canvas ref={base} />
      <canvas ref={over} className="board-top" />
    </div>
  );
}
