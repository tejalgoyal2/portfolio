import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { equationOf, settle, write } from './equations';
import { between, fit, paint, shades } from './paint';
import { onLayout } from '../life/layout';
import { afterPrint } from '../life/idle';
import { prefs } from '../life/prefs';
import { clamp, damp, smoothstep } from '../life/spring';

/**
 * The big drawing. It turns into whichever certificate is picked, one curve
 * becoming the other point by point, and its equation has one red number:
 * move across the drawing and the number changes and the curve is worked out
 * again, live. Leave and it settles back to the certificate's own value.
 * While you look, a second canvas on top shows how it's made: the circles that
 * carry the pen, or the hop from each dot to the next.
 */
const DRAW = 2.4;
const TURN = 0.85;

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
    let colours = null;
    let now = null; // the points on the canvas
    let goal = null; // where they're going
    let old = null; // what they were
    let t = 1; // how far the change has got
    let drawn = 0; // how much of the first drawing is done
    let p = 0;
    let aim = 0;
    let made = NaN; // the value `goal` was worked out for
    let touching = false;
    let clock = 0;
    let seen = false;
    let k = 1;

    const make = (v) => {
      const c = e.make(v);
      c.dots = c.brk[1] === 1 && c.n > 200;
      return c;
    };
    const label = (v) => eqRef.current?.querySelectorAll('.live').forEach((el) => (el.textContent = write(e, v)));
    const clear = (x) => x.clearRect(0, 0, x.canvas.width, x.canvas.height);
    const width = () => (cv.clientWidth < 260 ? 0.7 : 0.95);
    const full = (c, line, dot) => {
      clear(g);
      paint(g, c, colours, { k, width: width(), line, dot });
    };

    const show = (cert) => {
      e = equationOf(cert);
      colours = shades(cert.hue);
      p = aim = made = e.p;
      label(p);
      const next = make(p);
      clear(h);
      clock = 0;
      if (prefs.reduced || !now) {
        now = goal = next;
        t = 1;
        if (prefs.reduced) {
          drawn = 1;
          full(now);
        }
        return;
      }
      if (drawn < 1) {
        // still on the very first drawing: start this one instead
        now = goal = next;
        drawn = 0;
        clear(g);
        return;
      }
      old = now;
      goal = next;
      t = 0;
    };

    const size = () => {
      const changed = fit(cv);
      fit(top);
      k = cv.width / cv.clientWidth || 1;
      if (changed && now && drawn >= 1) full(now);
      else if (changed) drawn = prefs.reduced ? 1 : 0;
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
      h.strokeStyle = h.fillStyle = ink;
      h.lineWidth = 1.8 * k;
      h.lineJoin = h.lineCap = 'round';
      if (e.open) {
        const [x, y] = at(now, now.n - 1);
        h.globalAlpha = 0.18;
        blob(x, y, 6 + 6 * (0.5 + 0.5 * Math.sin(clock * 3)));
        h.globalAlpha = 1;
        blob(x, y, 3.6);
      } else if (e.life === 'arms') {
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
          h.globalAlpha = 0.35;
          h.beginPath();
          h.arc(x, y, Math.abs(r * u), 0, 7);
          h.stroke();
          h.globalAlpha = 0.9;
          h.beginPath();
          h.moveTo(x, y);
          h.lineTo(nx, ny);
          h.stroke();
          x = nx;
          y = ny;
        }
        h.globalAlpha = 1;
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
          h.globalAlpha = (1 - j / 6) * 0.9;
          h.beginPath();
          h.moveTo(ax, ay);
          h.lineTo(ax + (bx - ax) * w, ay + (by - ay) * w);
          h.stroke();
          if (!j) blob(ax + (bx - ax) * w, ay + (by - ay) * w, 4.5);
        }
        h.globalAlpha = 1;
      } else if (e.life === 'trace') {
        const i = Math.floor(clock * 110 * (e.slow || 1)) % now.n;
        let from = i;
        while (from > 0 && i - from < 90 && !now.brk[from]) from--;
        h.beginPath();
        for (let j = from; j <= i; j++) h[j === from ? 'moveTo' : 'lineTo'](...at(now, j));
        h.stroke();
        blob(...at(now, i), 4.5);
      }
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
        const ease = (x) => x * x * (3 - 2 * x);
        paint(g, now, colours, { from: ease(was), to: ease(drawn), k, width: width() });
        if (drawn === 1) clock = 0;
        return;
      }
      if (t < 1) {
        t = Math.min(1, t + dt / TURN);
        now = t < 1 ? between(old, goal, t) : goal;
        now.dots = goal.dots;
        // between a line and dots, it's the dots that travel
        let solid = 1;
        if (old.dots && goal.dots) solid = 0;
        else if (goal.dots) solid = 1 - smoothstep(0, 0.14, t);
        else if (old.dots) solid = smoothstep(0.82, 1, t);
        full(now, solid, 1 - solid);
        return;
      }
      if (!prefs.reduced) clock += dt;
      p = prefs.reduced ? aim : damp(p, aim, touching ? 9 : 5, dt);
      if (Math.abs(p - aim) < 1e-4 * (e.hi - e.lo)) p = aim;
      const v = settle(e, p);
      if (v !== made) {
        made = v;
        label(v);
        goal = make(v);
        if (!e.glide || prefs.reduced) {
          now = goal;
          full(now);
        }
      }
      if (e.glide && now !== goal) {
        // the same grains, walking over
        let far = 0;
        const c = { ...goal, xy: new Float32Array(now.xy) };
        for (let i = 0; i < c.xy.length; i++) {
          const d = goal.xy[i] - c.xy[i];
          far = Math.max(far, Math.abs(d));
          c.xy[i] += d * (1 - Math.exp(-7 * dt));
        }
        now = far < 0.002 ? goal : c;
        full(now);
      }
      if (!prefs.reduced) life();
    };

    const move = (ev) => {
      if (drawn < 1 || t < 1) return;
      const r = top.getBoundingClientRect();
      const x = clamp((ev.clientX - r.left) / r.width) * 2 - 1;
      touching = true;
      // the middle is the certificate's own number, the edges are as far as it goes
      aim = x < 0 ? e.p + (e.p - e.lo) * x : e.p + (e.hi - e.p) * x;
    };
    const leave = () => {
      touching = false;
      aim = e.p;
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
