// The cube's own small canvas, over the page. Loaded lazily, transparent, pointer-events
// off; it pauses when the tab is hidden, and it's drawn from the shared gsap.ticker, never
// a second rAF. Scrolling down lets the moves of the solve out, evenly enough that anyone
// who reads to the end sees it finish in Let's talk; scrolling up does nothing, so going
// back and forth gets it there sooner. When it's solved, and home (on the front page
// or in Let's talk), there's a small button under it that mixes it up again. It only
// draws when something on screen changed, by enough to see: a turn in flight, the cube
// moving (its slow turn, the float, a drag), the canvas moving. A cube tucked away off
// screen costs next to nothing.
import { gsap } from 'gsap';
import { Director } from '../cube/director';
import { SOLVES } from '../cube/solve';
import { FACES, FACE_AXIS } from '../cube/model';
import { bus } from '../life/bus';
import { prefs, onPrefsChange } from '../life/prefs';
import { settings } from '../life/settings';
import { createCubeView, CUBE_REACH } from './cube-view';
import { createPresence } from './presence';
import { throwStickers } from './stickers';
import { clack } from '../life/sound';
import { scroll } from '../life/scroll';
import { onLayout } from '../life/layout';
import { groundAt } from '../life/ground';
import { found } from '../life/discover';
import { pace as machine, onPace } from '../life/pace';

// how much scrolling a move takes: whatever spreads what's left over the way to Let's
// talk, but never so little that they pour out, nor so much that nothing seems to happen
const NEAREST = 130;
const FURTHEST = 620;

export async function startStage(canvas, hitBtn, host, again, shown = null) {
  const director = new Director(SOLVES, { instant: prefs.reduced, first: Math.floor(Math.random() * SOLVES.length) });
  const view = await createCubeView(canvas, director);
  if (!view) return null; // (no WebGL2: no cube, and nothing else misses it)
  const offPrefs = onPrefsChange(() => (director.instant = prefs.reduced));
  const presence = createPresence(view, hitBtn);
  const { solid, pose } = view;

  const pace = () => Math.max(NEAREST, Math.min(FURTHEST, (presence.lastStop() - scroll.y) / Math.max(1, director.left)));
  // the page may load part way down: it's got as far as it would have, and nobody has to watch it
  let y = scroll.y || window.scrollY;
  const all = director.plan.length;
  // the end of the way: its spot in Let's talk, or the foot of the page if that comes first
  const end = () => Math.min(presence.lastStop(), Math.max(1, scroll.max) - 4);
  // (all but the last turn: that one's always seen)
  director.arrive(Math.min(all - 1, Math.floor((all * y) / Math.max(1, end()))));
  director.roll(scroll.max && y >= end() ? all : 0.45); // (so the first one's quick to come)

  // The canvas is only as big as a box round the cube (not the whole screen), and rides to
  // it: a fraction of the pixels of a full-screen one. It's one of two sizes, for the cube in
  // the margin and the cube on the page, so what's behind it is made again once on the way
  // between them, not all the way down.
  let w = 0;
  let h = 0;
  let dpr = 1;
  let side = 0;
  let box = [NaN, NaN];
  let dirty = true; // something changed that the last drawn frame doesn't show
  const resize = () => {
    w = document.body.clientWidth;
    h = window.innerHeight;
    // A 1× display (most external monitors) stair-steps the hairline gaps between cubies
    // even with antialiasing, so that's drawn at 2× and the browser brings it down
    const d = window.devicePixelRatio || 1;
    dpr = d < 1.5 ? 2 : Math.min(d, 2);
    // (a machine that can't keep up gets as many as its screen has, then fewer)
    if (machine.level) dpr = Math.min(dpr, [2, Math.max(1, Math.min(d, 1.25)), 1, 0.75][machine.level]);
    view.resize(w, h);
    side = 0;
    dirty = true;
  };
  // (its corners never reach past `size`; the rest is for the jelly, and for the hop when it's done)
  const roomFor = (size, hop) => Math.ceil((size * (hop ? 1.32 : 1.1) + 12) / 16) * 16;
  const frameBox = (st) => {
    const { small, big } = presence.sizes();
    const want = st.r * 2 <= small * 1.08 ? roomFor(small * 1.08, true) : roomFor(Math.max(big, st.r * 2), st.hopping);
    if (want !== side) {
      side = want;
      solid.size(side * dpr, side * dpr);
      canvas.style.width = canvas.style.height = `${side}px`;
      box = [NaN, NaN];
    }
    const [bx, by] = [Math.round(st.x - side / 2), Math.round(st.y - side / 2)];
    if (bx === box[0] && by === box[1]) return;
    // the canvas and the view inside it move together, in the same drawn frame
    box = [bx, by];
    canvas.style.transform = `translate3d(${bx}px,${by}px,0)`;
    view.setCrop(bx, by, side);
    dirty = true;
  };
  resize();
  window.addEventListener('resize', resize);
  const offPace = onPace(resize);
  solid.whenBack(() => (dirty = true));

  // ---- input: the paper-press listener asks us first (src/life/paper.js)
  let hidden = false;
  bus.cubeAt = (x, y) => (settings.cube && !hidden && solid.alive() ? view.pick(x, y) : null);
  // while the opening's played again there's no cube: not to see, nor to touch
  bus.hide = (on) => {
    hidden = on;
    canvas.classList.toggle('is-ready', !on);
    if (on) presence.hide();
    else presence.reveal();
  };
  // a click twists the face under it clockwise (Shift for anticlockwise) and the twist
  // stays: the solve carries on from wherever you leave it
  bus.twist = (face, back = false) => {
    const turns = back ? 3 : 1;
    director.click(face, turns);
    found('twist');
    presence.kick(1);
    return turns;
  };
  bus.orbit = (dx, dy) => {
    found('orbit');
    presence.orbit(dx, dy);
  };
  bus.release = (vx, vy) => presence.release(vx, vy);

  const shuffle = () => {
    if (director.shuffle()) presence.kick(1.4);
  };
  // keyboard: focus the cube's handle, then U D F B R L twist that face, and S mixes it up
  const onKey = (e) => {
    const k = e.key.toUpperCase();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (FACES.includes(k)) bus.twist(k, e.shiftKey);
    else if (e.key === 'Enter' || e.key === ' ') bus.twist('F', e.shiftKey);
    else if (k === 'S') shuffle();
    else return;
    e.preventDefault();
  };
  hitBtn?.addEventListener('keydown', onKey);
  again?.addEventListener('click', shuffle);

  // The button that mixes it up. It belongs to the cube's two homes, not to the cube: it's
  // offered once the cube's solved, full size and settled in one of them, with the page at rest,
  // and it goes the moment the cube sets off. So it never rides along, and scrolling to and fro
  // over the edge can't flicker it: that never comes to rest. It's put in place while nobody can
  // see it and stays there: on the page, or on the screen where the cube stays put too.
  // Mixed up already, there's nothing for it to do
  const SETTLE = 0.25; // s at home and still (and longer than the fade: it's gone before it's moved)
  let offered = '';
  let still = 0;
  let moved = false;
  const place = (st) => {
    const r = st.r * 0.98;
    // under it, or over it where there's no room under
    const y = st.restY + r + 40 < h ? st.restY + r : st.restY - r - 34;
    const bw = again.offsetWidth;
    const x = Math.min(w - bw - 8, Math.max(8, st.x - bw / 2));
    again.style.position = st.pinned ? 'fixed' : 'absolute';
    again.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y + (st.pinned ? 0 : scroll.y))}px,0)`;
    again.dataset.ground = groundAt(y);
    moved = false;
  };
  /** Once a frame, with how the cube stands; with nothing, there's no cube to speak of. */
  const offer = (st, dt = 0) => {
    if (!again) return;
    const home = st && director.solved && !st.hopping && st.seen ? st.home : '';
    if (offered) {
      if (home === offered) return moved && place(st);
      offered = '';
      still = 0;
      // (whoever pressed it from the keyboard is left on the cube, not nowhere)
      if (document.activeElement === again) hitBtn?.focus({ preventScroll: true });
    } else {
      still = home && Math.abs(scroll.v) < 20 ? still + dt : 0;
      if (still < SETTLE) return;
      offered = home;
      place(st);
    }
    again.classList.toggle('is-on', !!offered);
    again.disabled = !offered;
  };
  const offLayout = onLayout(() => (moved = true));

  // each turn, as it starts: a jelly squash along its axis, and, for one you made, the click of the plastic
  let lastActive = null;
  const onTurn = (a) => {
    const mine = a.kind === 'visitor';
    presence.wobble(FACE_AXIS[a.move.face].axis, mine ? 0.085 : a.duration < 0.16 ? 0.045 : 0.03);
    if (mine) clack(a.duration);
  };

  let shownOn = true;
  let sinceDraw = 0;
  let draws = 0;
  let laidOut = false; // the cubies are where the view last put them
  let tucked = false; // wholly off screen, canvas cleared
  const drawn = { x: NaN, y: 0, size: [0, 0, 0], turn: [0, 0, 0, 1], edge: -1 }; // what the last drawn frame showed
  /** Roughly how far (in CSS px) any point of the cube has moved since the last drawn frame. */
  const drift = (r) => {
    const dot = Math.min(1, Math.abs(pose.turn.reduce((s, v, i) => s + v * drawn.turn[i], 0)));
    const grow = Math.max(...pose.size.map((v, i) => Math.abs(v - drawn.size[i]))) * CUBE_REACH;
    return Math.hypot(pose.x - drawn.x, pose.y - drawn.y) + 2 * Math.acos(dot) * r + grow;
  };
  /**
   * Wholly outside the viewport: the cube's bounding sphere (jelly and all), seen
   * through the camera's perspective, doesn't reach the screen on some side.
   */
  const offScreen = (st) => {
    const R = CUBE_REACH * Math.max(...pose.size);
    const D = view.eye;
    // where the sphere's outline lands along one screen axis, measured from the screen's middle
    const out = (off, half) => {
      const c = Math.atan(off / D);
      const a = Math.asin(Math.min(1, R / Math.hypot(off, D)));
      return D * Math.tan(c + a) < -half - 1 || D * Math.tan(c - a) > half + 1;
    };
    return out(st.x - w / 2, w / 2) || out(st.y - h / 2, h / 2);
  };

  const frame = (time, deltaMs) => {
    if (document.hidden) return;
    const dt = Math.min(deltaMs / 1000, 0.1);
    // only ever by going down; and whoever gets to the end sees it done, whatever's left
    if (scroll.y > y + 0.5 && !hidden) director.roll(scroll.max && scroll.y >= end() ? director.plan.length : (scroll.y - y) / pace());
    y = scroll.y;
    // the last turn's worth seeing, so it waits till it can be: not off the edge, not switched
    // off, not in the middle of a long jump down the page
    director.hold = hidden || !settings.cube || !solid.alive() || !presence.state.seen || Math.abs(scroll.v) > 1500;
    const done = director.tick(dt);
    if (done.length) laidOut = false;
    // switched off in Page settings: the solve keeps time, nothing is drawn
    if (settings.cube !== shownOn) {
      shownOn = settings.cube;
      document.documentElement.classList.toggle('cube-off', !shownOn);
      if (!shownOn) {
        bus.cursorHint = null;
        solid.clear();
      }
      dirty = true;
    }
    if (!shownOn || !solid.alive()) return offer(null);
    presence.update(dt);
    const st = presence.state;
    if (director.active && director.active !== lastActive && !director.instant) onTurn(director.active);
    lastActive = director.active;
    if (done.some((c) => c.solved)) {
      found('solved');
      presence.celebrate();
      if (!prefs.reduced) throwStickers(host, st);
    }
    offer(st, dt);
    // the cubies only move while a turn is in flight, or the moment one lands
    if (director.active || !laidOut) {
      view.update();
      laidOut = !director.active;
      dirty = true;
    }
    frameBox(st);
    // wholly off screen (slid out past the edge while a band goes by): nothing to draw
    if (offScreen(st)) {
      if (!tucked) solid.clear();
      tucked = dirty = true;
      return;
    }
    // where every frame's too many, only turning slowly: every other one, then every third
    sinceDraw += deltaMs;
    if (machine.level > 1 && !director.active && !st.hopping && Math.abs(scroll.v) < 40 && sinceDraw < (machine.level > 2 ? 48 : 30)) return;
    // and only when something you could see has changed: a fifth of a pixel is nothing
    if (!dirty && drift(st.r) < 0.2 && Math.abs(st.edge - drawn.edge) < 0.004) return;
    view.draw(st.edge);
    Object.assign(drawn, { x: pose.x, y: pose.y, size: pose.size, turn: pose.turn, edge: st.edge });
    dirty = tucked = false;
    sinceDraw = 0;
    draws++;
  };
  gsap.ticker.add(frame);

  // fade the canvas in once the first frame is drawn and its turn has come
  requestAnimationFrame(() =>
    requestAnimationFrame(async () => {
      await shown;
      if (hidden) return;
      canvas.classList.add('is-ready');
      presence.reveal();
    })
  );

  // a read-only peek for anyone curious in the console
  window.__cube = {
    /** Moves left before it's solved. */
    get left() {
      return director.plan.length;
    },
    get solved() {
      return director.state.isSolved();
    },
    get yourTwists() {
      return director.twists;
    },
    /** Frames actually drawn so far (it skips the ones where nothing changed). */
    get draws() {
      return draws;
    },
  };

  return {
    stop() {
      gsap.ticker.remove(frame);
      window.removeEventListener('resize', resize);
      hitBtn?.removeEventListener('keydown', onKey);
      again?.removeEventListener('click', shuffle);
      offer(null);
      offLayout();
      offPrefs();
      offPace();
      presence.dispose();
      view.dispose();
      for (const k of ['cubeAt', 'hide', 'twist', 'orbit', 'release']) bus[k] = null;
      document.documentElement.classList.remove('cube-off');
      delete window.__cube;
      canvas.classList.remove('is-ready');
    },
  };
}
