// Where the cube is and how it behaves:
// - big in the hero's slot; as the hero scrolls away it travels down to its
//   one home in the margin (bottom right), sized to the margin, and slides out
//   past the edge while a full-width band (the wire, the rows, the filmstrip)
//   goes by;
// - it never follows the cursor: it only turns slowly (~0.15 rad/s), slows
//   down while the cursor is near so a face is easy to hit; a click twists the
//   face under it (Shift for the other way); hold and drag to turn the whole
//   cube and look at it from any side (it keeps the view, with a little glide);
// - at the end it comes back out of the margin into its own spot in Let's talk,
//   big again, so the last moves of the solve play where you can see them. And there
//   it stays, in the middle of the screen, while that page goes by behind it: the
//   column it's in is empty all the way down. (Where it isn't, on a narrow screen, it
//   goes back to the margin once its spot has scrolled off);
// - it leans a little towards the cursor when you're near, and jolts when a
//   face you turned snaps round, on a quick spring; left alone, it only turns;
// - and a bit jelly: every turn squashes it a touch along the turning axis
//   (bulging round the middle) and it springs back, so a run of quick turns
//   while it speed-solves wobbles through like a jelly instead of rattling;
// - touch: a tap twists a face. Reduced motion: no turn, no fidget.
import { gsap } from 'gsap';
import { pointer } from '../life/pointer';
import { prefs } from '../life/prefs';
import { groundAt } from '../life/ground';
import { measureMask, OVER_UI } from '../life/paper';
import { onLayout } from '../life/layout';
import { bus } from '../life/bus';
import { Spring, clamp, lerp, smoothstep } from '../life/spring';
import { CUBE_REACH } from './cube-view';
import { about, after, tilted, turns, unit } from './maths';
import { scroll } from '../life/scroll';

const NEAR = 160;
const TURN_RATE = 0.15;
const EDGE_FOR = { paper: 0, ink: 1, red: 0.6 };

export function createPresence(view, hitBtn) {
  const slotEl = document.querySelector('[data-cube-home="hero"]');
  const finaleEl = document.querySelector('[data-cube-home="contact"]');
  const containerEl = document.querySelector('.press-container');

  // the slot and the page's text, in document coordinates
  let slot = null; // { x, y, w, h }
  let finale = null;
  let stays = false; // there's room beside everything in Let's talk for it to stay
  let containerW = window.innerWidth * 0.92;
  let mask = []; // { x, y, w, h }
  // the page's width without the scrollbar, measured on layout changes (reading it per frame forces
  // a style recalc). The body's: the root says it's as wide as the window, whatever's kept for the bar
  let vwNow = document.body.clientWidth;
  const measure = () => {
    const sy = window.scrollY;
    if (slotEl) {
      const r = slotEl.getBoundingClientRect();
      slot = { x: r.left, y: r.top + sy, w: r.width, h: r.height };
    }
    if (finaleEl) {
      const r = finaleEl.getBoundingClientRect();
      finale = r.width > 0 ? { x: r.left, y: r.top + sy, w: r.width, h: r.height } : null;
      const sheet = document.querySelector('.grateful-sheet')?.getBoundingClientRect();
      stays = !!finale && (!sheet || sheet.right < r.left + r.width * 0.08);
    }
    if (containerEl) containerW = containerEl.getBoundingClientRect().width;
    vwNow = document.body.clientWidth;
    mask = measureMask(4, false);
  };
  measure();
  const offLayout = onLayout(measure);

  const vw = () => vwNow;
  const vh = () => window.innerHeight;
  const phone = () => vw() < 720;
  const margin = () => (vw() - containerW) / 2;
  const dockSize = () => (phone() ? 58 : clamp(margin() - 18, 64, 150));

  /** Corner centres: 0 bottom-right, 1 top-right, 2 bottom-left, 3 top-left. */
  function corner(i, s) {
    const m = phone() ? 10 : Math.max(8, (margin() - s) / 2);
    const right = i === 0 || i === 1;
    const bottom = i === 0 || i === 2;
    return {
      x: right ? vw() - m - s / 2 : m + s / 2,
      y: bottom ? vh() - 22 - s / 2 : 52 + s / 2,
    };
  }

  /** How much text a circle at (cx, cy) would cover. */
  function overlap(cx, cy, r) {
    const sy = scroll.y;
    let s = 0;
    for (const b of mask) {
      const top = b.y - sy;
      if (top > cy + r || top + b.h < cy - r) continue;
      const ox = Math.max(0, Math.min(cx + r, b.x + b.w) - Math.max(cx - r, b.x));
      const oy = Math.max(0, Math.min(cy + r, top + b.h) - Math.max(cy - r, top));
      s += ox * oy;
    }
    return s;
  }

  // one home in the margin, bottom right. When something full-width passes
  // through it (the wire, the work rows, the filmstrip) the cube slides out
  // past the edge and back — never hopping corner to corner. Decided with a
  // little patience either way, so a band skimming past doesn't flick it.
  let blockedFor = 0;
  let clearFor = 0;
  let blocked = false;

  const dockX = new Spring(0, 0.55, 0.86);
  const dockY = new Spring(0, 0.55, 0.86);
  const away = new Spring(0, 0.75, 1);
  const turnRate = new Spring(1, 0.6, 1);
  const edge = new Spring(0, 0.5, 1);
  const shown = new Spring(0, 0.7, 1);
  let hidden = false; // off the page altogether, while the opening's played again

  // starts (and, under reduced motion, stays) on a three-quarter view
  const TURN_REST = 1.1;
  let turn = TURN_REST;
  let frame = 0;
  let first = true;
  const spin = { v: 0 };
  const pop = { v: 1 };
  let hopping = false; // done, and showing off: it needs more room than usual
  // the visitor's own view of the cube: a drag turns it, and it glides to rest
  let orbitQ = [0, 0, 0, 1];
  const ACROSS = [1, 0, 0];
  const UP = [0, 1, 0];
  let dragging = false;
  let glideX = 0;
  let glideY = 0;
  const ORBIT = 0.0085; // rad per px dragged
  const pushed = (dx, dy) => (orbitQ = unit(turns(about(ACROSS, dy * ORBIT), about(UP, dx * ORBIT), orbitQ)));
  function orbit(dx, dy) {
    dragging = true;
    glideX = glideY = 0;
    pushed(dx, dy);
  }
  function release(vx, vy) {
    dragging = false;
    glideX = Math.max(-1600, Math.min(1600, vx));
    glideY = Math.max(-1600, Math.min(1600, vy));
  }
  // `home`: which of its two spots it's in ('hero', 'contact'), all of it there and full size, or
  // '' anywhere else. `restY` is where it is without the float; `pinned`: there, it stays put
  // on the screen while the page goes by, rather than going with it
  const state = { x: 0, y: 0, r: 0, seen: false, home: '', restY: 0, pinned: false };

  // the jelly: a squash along each of the cube's own axes, on a quick bouncy spring
  const sq = [0, 0, 0];
  const sqV = [0, 0, 0];
  /** A turn about this axis (0 x, 1 y, 2 z): squash along it, bulge round it. */
  const wobble = (axis, amt) => {
    if (prefs.reduced) return;
    for (let i = 0; i < 3; i++) sqV[i] += i === axis ? -amt * 9 : amt * 4.5;
  };

  // a small wobble on a quick spring (x and y tilt), kicked by twists
  const jig = { x: 0, y: 0, vx: 0, vy: 0 };
  const kick = (amt = 1) => {
    jig.vx += (Math.random() - 0.5) * 3.2 * amt;
    jig.vy += (Math.random() - 0.5) * 3.2 * amt;
  };
  const BASE = tilted(0.5, -0.7);
  const TURN_ABOUT = unit([0.18, 1, 0.12]);
  let lastHit = '';
  let lastHitAt = '';

  function update(dt) {
    frame++;
    const reduced = prefs.reduced;
    const W = vw();
    const H = vh();

    // ---- home: the hero slot, travelling to a docked margin corner
    const ds = dockSize();
    const cp = corner(0, ds);
    if (frame % 3 === 1 || first) blocked = overlap(cp.x, cp.y, ds * 0.46) >= 1;
    if (blocked) {
      blockedFor += dt;
      clearFor = 0;
    } else {
      clearFor += dt;
      blockedFor = 0;
    }
    if (first) away.target = blocked ? 1 : 0;
    else if (blockedFor > 0.2) away.target = 1;
    else if (clearFor > 0.45) away.target = 0;
    dockX.target = cp.x;
    dockY.target = cp.y;
    let sx = cp.x;
    let sy = cp.y;
    let ss = ds;
    let t = 1;
    if (slot) {
      sx = slot.x + slot.w / 2;
      sy = slot.y + slot.h / 2 - scroll.y;
      ss = slot.w;
      // (never before the page has moved, however tall the window: at the top, it's home)
      t = smoothstep(Math.min(H * 0.42, slot.y + slot.h / 2), -H * 0.04, sy);
    }
    if (first || reduced) {
      dockX.snap(dockX.target);
      dockY.snap(dockY.target);
      away.snap(away.target);
    } else {
      dockX.step(dt);
      dockY.step(dt);
      away.step(dt);
    }

    let size = lerp(ss, ds, t);
    const float = reduced ? 0 : Math.sin((performance.now() / 1000) * 0.9) * 3;
    // slid out past the right edge while something wide goes by
    const out = clamp(away.value, 0, 1.1) * (W - dockX.value + ds * 0.6);
    let cx = lerp(sx, dockX.value + out, t);
    let restY = lerp(sy, dockY.value, t);
    let cy = restY + float * (1 - t * 0.6);
    let home = slot && t < 0.001 ? 'hero' : '';
    // the finale: out of the margin and into its spot in Let's talk
    if (finale) {
      const fy = finale.y + finale.h / 2 - scroll.y;
      let u = smoothstep(H * 1.05, H * 0.5, fy);
      if (!stays) u *= smoothstep(-H * 0.35, -H * 0.02, fy); // and away again
      if (u > 0) {
        cx = lerp(cx, finale.x + finale.w / 2, u);
        // it comes up the page with its spot as far as the middle of the screen, and stops
        const to = stays ? Math.max(fy, H * 0.5) : fy;
        restY = lerp(restY, to, u);
        cy = lerp(cy, to + float * 0.6, u);
        size = lerp(size, finale.w, u);
        // (as far as it gets: in a very tall window the page ends before its spot's half way up)
        const most = smoothstep(H * 1.05, H * 0.5, finale.y + finale.h / 2 - scroll.max);
        home = most > 0.5 && u > most - 0.001 ? 'contact' : '';
      }
    }
    const rad = Math.max(0, size / 2);

    // ---- near the cursor: slow the turn so a face is easy to hit
    const dc = pointer.active ? Math.hypot(pointer.x - cx, pointer.y - cy) - rad * 0.7 : Infinity;
    // not while the pointer is on the running head or its settings card, even where they cover the cube
    const near = !hidden && prefs.fine && dc < NEAR && !pointer.target?.closest?.(OVER_UI);
    // over the cube, the cursor becomes a little turning arrow (checked every few frames)
    if (frame % 3 === 0) bus.cursorHint = near && rad > 8 && view.pick(pointer.x, pointer.y) ? 'rotate' : null;
    turnRate.target = reduced || dragging ? 0 : near ? 0.15 : 1;
    // a released drag glides a moment, then stops
    if (!dragging && (Math.abs(glideX) > 1 || Math.abs(glideY) > 1)) {
      const f = Math.exp(-4 * dt);
      pushed(glideX * dt, glideY * dt);
      glideX *= f;
      glideY *= f;
    }
    turnRate.step(dt);
    turn += dt * TURN_RATE * turnRate.value;
    edge.target = EDGE_FOR[groundAt(cy)] ?? 0;
    if (first) edge.snap(edge.target);
    else edge.step(dt);

    // ---- how it stands (one unit is one CSS pixel)
    const g = view.pose;
    g.x = cx - W / 2;
    g.y = H / 2 - cy;
    const show = shown.step(dt);
    const base = Math.max(0.001, (rad / CUBE_REACH) * (0.92 + 0.08 * show) * pop.v);
    for (let i = 0; i < 3; i++) {
      sqV[i] += (-170 * sq[i] - 9 * sqV[i]) * dt;
      sq[i] = clamp(sq[i] + sqV[i] * dt, -0.12, 0.12);
    }
    g.size = sq.map((v) => base * (1 + v));
    // lean towards a nearby cursor, wobble back
    if (!reduced) {
      const lean = near && !dragging ? 0.13 : 0;
      const tx = lean * clamp((pointer.y - cy) / Math.max(40, rad * 2), -1, 1);
      const ty = lean * clamp((pointer.x - cx) / Math.max(40, rad * 2), -1, 1);
      jig.vx += (60 * (tx - jig.x) - 7 * jig.vx) * dt;
      jig.vy += (60 * (ty - jig.y) - 7 * jig.vy) * dt;
      jig.x += jig.vx * dt;
      jig.y += jig.vy * dt;
    }
    g.turn = turns(orbitQ, tilted(jig.x, jig.y), about(UP, spin.v), after(BASE, about(TURN_ABOUT, reduced ? TURN_REST : turn)));
    first = false;
    state.edge = edge.value;

    state.x = cx;
    state.y = cy;
    state.r = rad;
    state.home = home;
    state.restY = restY;
    state.pinned = home === 'contact' && stays;
    state.near = near;
    state.hopping = hopping;
    // more of it on the screen than off, wherever it's meant to be: that's all there is to it
    state.seen = !hidden && rad > 8 && cx > 0 && cx < W && cy > 0 && cy < H;

    // ---- the keyboard handle rides over the cube (transform only)
    if (hitBtn) {
      const s = Math.round(rad * 2);
      const key = `${s}`;
      if (key !== lastHit) {
        lastHit = key;
        hitBtn.style.width = hitBtn.style.height = `${s}px`;
      }
      // whole pixels: an invisible target needs no more, and the float then writes it a few times a second, not every frame
      const at = `translate3d(${Math.round(cx - rad)}px,${Math.round(cy - rad)}px,0)`;
      if (at !== lastHitAt) hitBtn.style.transform = lastHitAt = at;
    }
  }

  /** How big it's drawn, in the two places it can be: in the margin, and in its spots on the page. */
  const sizes = () => ({ small: dockSize(), big: Math.max(slot?.w || 0, finale?.w || 0, dockSize()) });
  /** How far down the page it's settled into its spot in Let's talk. */
  const lastStop = () => (finale ? finale.y + finale.h / 2 - vh() / 2 : Infinity);

  /** The solve completes: a hop and one full turn, settling back. */
  let party = null;
  function celebrate() {
    if (prefs.reduced) return;
    party?.kill(); // (solved again while it was still showing off)
    gsap.fromTo(spin, { v: 0 }, { v: Math.PI * 2, duration: 1.6, ease: 'power3.inOut', overwrite: true });
    hopping = true;
    party = gsap
      .timeline({ onComplete: () => (hopping = false) })
      .to(pop, { v: 1.14, duration: 0.35, ease: 'power2.out' })
      .to(pop, { v: 1, duration: 1.1, ease: 'elastic.out(1, 0.45)' });
  }

  /** Gone at once, and nothing about it answers; back the way it first came. */
  function hide() {
    hidden = true;
    shown.target = 0;
  }

  function reveal() {
    hidden = false;
    shown.target = 1;
  }

  function dispose() {
    offLayout();
    bus.cursorHint = null;
  }

  return { update, celebrate, reveal, hide, dispose, orbit, release, kick, wobble, state, sizes, lastStop };
}
