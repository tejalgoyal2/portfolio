import { gsap } from 'gsap';
import { prefs } from './prefs';
import { meep, parp } from './sound';

/**
 * A little line-drawn car that drives along a path as you scroll — over the
 * rule under the Profile headline, over the mountains into Experience.
 *
 * It doesn't snap to the scroll: the scroll sets where it's heading and the
 * car drives there — pulling away, cruising, easing to a stop — on a soft
 * spring, so a flick of the wheel is a burst of speed, not a teleport. The
 * wheels turn with the distance covered, the body squats back when it pulls
 * away and dips when it brakes, and when it turns round it swings about with a
 * little hop (a quick flip through side-on, overshooting a touch) rather than
 * snapping. While it's moving it puffs little clouds of exhaust that drift
 * back and fade.
 *
 * Off screen it keeps driving in its head (a few sums, nothing drawn), so it
 * comes back into view exactly where it would be — never jumping to catch up.
 * Reduced motion: parked, no puffs.
 *
 * With `play` you can play with it, and it lets you know, a little: once you've stopped
 * scrolling with it on the screen, its lights wink twice and it gives a puff, and again
 * now and then, a few times at most and never after you've tried it. Point at the saloon
 * and it revs, lights on; click it and it hops, and hoots. The van's is a different trick:
 * its surfboard goes up, over, and lands back on the roof, and it has a lower voice. Keep hold
 * of either and the horn stays on, the whole car shaking with it, until you let go (or the
 * battery does). A click on either is theirs: the paper under them doesn't ripple.
 *
 *   startCar(host, { pathAt(s) → { x, y, angle }, length(), target() → s, scale, kind })
 *   kind: 'sedan' (the little saloon) | 'van' (a camper with a surfboard on top)
 *   Returns a stop function; stop.state is the live { s, v, face, x, y } for
 *   anything that wants to follow the car (the boulder on the ridge).
 */
const W = 64;
const BASE = 27; // where the wheels touch the ground, in the drawing's units
const LEAN = 9000; // ms on the horn before the battery's flat
const WHEELS = `<g transform="translate(16 22)"><g class="car-spin"><circle r="5"/><path d="M-3.2 0H3.2M0 -3.2V3.2"/></g></g>
  <g transform="translate(48 22)"><g class="car-spin"><circle r="5"/><path d="M-3.2 0H3.2M0 -3.2V3.2"/></g></g>`;
export const VAN_SVG = `<svg class="car-svg" viewBox="0 0 64 30" width="64" height="30" aria-hidden="true">
  <g class="car-body">
    <path class="car-board" d="M11 3.4Q26 -0.6 41 3.4Q26 5.2 11 3.4Z"/>
    <path class="car-pipe" d="M15 5V3.8M37 5V3.8"/>
    <path class="car-shell" d="M4 22V9Q4 5 8 5H43Q48 5 51 9L57.5 15Q60 16 60 19V22H54.5A6.5 6.5 0 0 0 41.5 22H22.5A6.5 6.5 0 0 0 9.5 22Z"/>
    <path class="car-glass" d="M8 8.6H18V13.6H8ZM21 8.6H31V13.6H21ZM34 8.6H42V13.6H34ZM45 8.6H49.6L54.4 14H45Z"/>
    <path class="car-stripe" d="M5 17.4H59"/>
    <circle class="car-lamp" cx="58.4" cy="18.3" r="1.1"/>
    <path class="car-beep" d="M65 9.500q3.500-1.500 5-4.500M68 14.500q5-1 8.500-4.500"/>
    <path class="car-pipe" d="M4.2 20.6H1.6"/>
  </g>
  ${WHEELS}
</svg>`;
export const CAR_SVG = `<svg class="car-svg" viewBox="0 0 64 30" width="64" height="30" aria-hidden="true">
  <g class="car-body">
    <path class="car-shell" d="M4 22V16Q4 13 7 13H14L20 6.5Q21.5 5 24 5H38Q40.5 5 42 6.5L48 13L56 14Q60 14.8 60 18V22H54.5A6.5 6.5 0 0 0 41.5 22H22.5A6.5 6.5 0 0 0 9.5 22Z"/>
    <path class="car-glass" d="M22.5 12 25.8 7.6H31V12ZM33 12V7.6H38.2L41.6 12Z"/>
    <path class="car-stripe" d="M10 17.4H54"/>
    <circle class="car-lamp" cx="57.4" cy="16.4" r="1.1"/>
    <path class="car-light" d="M59.5 14.6L84 7.5V25L59.5 18Z"/>
    <path class="car-beep" d="M66 6.5q3.500-1.500 5-4.500M69 11.500q5-1 8.500-4.500"/>
    <path class="car-pipe" d="M4.2 20.6H1.6"/>
  </g>
  <g transform="translate(16 22)"><g class="car-spin"><circle r="5"/><path d="M-3.2 0H3.2M0 -3.2V3.2"/></g></g>
  <g transform="translate(48 22)"><g class="car-spin"><circle r="5"/><path d="M-3.2 0H3.2M0 -3.2V3.2"/></g></g>
</svg>`;

export function startCar(host, { pathAt, length, target, scale = 1, className = '', kind = 'sedan', play = false }) {
  const el = document.createElement('div');
  el.className = `press-car ${className}`.trim();
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = kind === 'van' ? VAN_SVG : CAR_SVG;
  el.style.setProperty('--car-scale', scale);
  host.appendChild(el);
  const body = el.querySelector('.car-body');
  const wheels = [...el.querySelectorAll('.car-spin')];

  let s = target();
  let v = 0;
  let face = 1;
  let faceV = 1; // what's drawn: eases through 0 when it turns round
  let flipFrom = 1;
  let flipT = 1;
  let spin = 0;
  let pitch = 0;
  let puffClock = 0;
  let on = false;
  const state = { s, v: 0, face: 1, x: 0, y: 0, angle: 0 };
  const wrote = { at: '', tilt: '', deg: '' };

  const place = (dt, draw = true) => {
    const len = Math.max(1, length());
    const goal = Math.max(0, Math.min(len, target()));
    if (prefs.reduced || dt === 0) {
      s = goal;
      v = 0;
    } else {
      // drive there: a soft spring (pull away, cruise, ease in), with a top speed
      const prevV = v;
      v += (7 * (goal - s) - 5.2 * v) * dt;
      v = Math.max(-900, Math.min(900, v));
      s += v * dt;
      const accel = (v - prevV) / dt;
      // squat back pulling away, dip braking — about the rear wheel
      const want = Math.max(-5, Math.min(5, -accel * 0.004 * face));
      pitch += (want - pitch) * (1 - Math.exp(-10 * dt));
      spin += (v * dt) / (5 * scale);
      const was = face;
      if (v > 6) face = 1;
      else if (v < -6) face = -1;
      if (face !== was) {
        flipFrom = faceV;
        flipT = 0;
      }
    }
    // the turn: through side-on and a touch past, with a hop
    let hop = 0;
    if (flipT < 1 && !prefs.reduced && dt > 0) {
      flipT = Math.min(1, flipT + dt / 0.42);
      const c = 1.6;
      const e = 1 + (c + 1) * (flipT - 1) ** 3 + c * (flipT - 1) ** 2; // back.out
      faceV = flipFrom + (face - flipFrom) * e;
      hop = Math.sin(Math.PI * flipT) * 7 * scale;
    } else faceV = face;
    const p = pathAt(s);
    Object.assign(state, { s, v, face, x: p.x, y: p.y, angle: p.angle });
    if (!draw) return;
    const k = scale;
    // written only when something changed: a parked van costs nothing
    const at = `translate3d(${(p.x - (W / 2) * k).toFixed(1)}px, ${(p.y - BASE * k - hop).toFixed(1)}px, 0) rotate(${p.angle.toFixed(2)}rad) scaleX(${faceV.toFixed(3)})`;
    if (at !== wrote.at) el.style.transform = wrote.at = at;
    const tilt = `rotate(${(pitch * face).toFixed(2)} 16 22)`;
    if (tilt !== wrote.tilt) body.setAttribute('transform', (wrote.tilt = tilt));
    const deg = ((spin * 180) / Math.PI).toFixed(1);
    if (deg !== wrote.deg) {
      wrote.deg = deg;
      wheels.forEach((w) => w.setAttribute('transform', `rotate(${deg})`));
    }

    // exhaust while it's moving: more often the faster it goes
    const speed = Math.abs(v);
    puffClock -= dt;
    if (!prefs.reduced && speed > 28 && puffClock <= 0) {
      puffClock = Math.max(0.06, 0.2 - speed / 3000);
      puff(p, k);
    }
  };

  function puff(p, k) {
    // the pipe, behind the car, turned with the road
    const back = -face * (W / 2 - 1.5) * k;
    const up = -(BASE - 20.6) * k;
    const c = Math.cos(p.angle);
    const sn = Math.sin(p.angle);
    const x = p.x + back * c - up * sn;
    const y = p.y + back * sn + up * c;
    const dot = document.createElement('span');
    dot.className = 'car-puff';
    const r = (3 + Math.random() * 3) * k;
    dot.style.width = dot.style.height = `${r * 2}px`;
    dot.style.left = `${x - r}px`;
    dot.style.top = `${y - r}px`;
    host.appendChild(dot);
    const dx = -face * (14 + Math.random() * 16) * k;
    const dy = -(8 + Math.random() * 12) * k;
    const a = dot.animate(
      [
        { transform: 'translate(0,0) scale(0.35)', opacity: 0.7 },
        { transform: `translate(${dx * 0.5}px,${dy * 0.4}px) scale(1)`, opacity: 0.45, offset: 0.35 },
        { transform: `translate(${dx}px,${dy}px) scale(1.7)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)' }
    );
    a.onfinish = () => dot.remove();
  }

  // ---- playing with it
  const svg = el.querySelector('.car-svg');
  const light = el.querySelector('.car-light');
  const beep = el.querySelector('.car-beep');
  const board = el.querySelector('.car-board');
  let winks = 0; // how many times it's let you know
  let restFor = 0;
  let known = !play || prefs.reduced;
  let flying = null; // the surfboard, while it's up
  const here = () => puff({ x: state.x, y: state.y, angle: state.angle }, scale);
  const wink = () => light?.animate([{ opacity: 0 }, { opacity: 0.8 }, { opacity: 0 }, { opacity: 0.8 }, { opacity: 0 }], { duration: 760, easing: 'ease-in-out' });
  const rattle = () => board?.animate(Array.from({ length: 7 }, (_, i) => ({ transform: `rotate(${i % 6 ? (i % 2 ? -5 : 4) : 0}deg)` })), { duration: 420 });
  const rev = () => {
    known = true;
    if (prefs.reduced) return;
    svg.animate(Array.from({ length: 13 }, (_, i) => ({ translate: `0 ${i % 2 && i < 12 ? -1.1 : 0}px` })), { duration: 620 });
    if (!flying) rattle();
    [0, 130, 300].forEach((t) => setTimeout(here, t));
  };
  const hop = () => {
    svg.animate([{ translate: '0 0' }, { translate: '0 -9px', offset: 0.35, easing: 'ease-in' }, { translate: '0 0', offset: 0.7 }, { translate: '0 -2px', offset: 0.84 }, { translate: '0 0' }], { duration: 460, easing: 'ease-out' });
    beep?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.35 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.55 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 640 });
    wink();
  };
  // the van ducks to throw it, up it goes, once round, and the springs give as it lands
  const kickflip = () => {
    if (flying) return;
    const N = 40;
    flying = board.animate(
      Array.from({ length: N + 1 }, (_, i) => {
        const u = i / N;
        const turn = u * u * (3 - 2 * u);
        return { transform: `translateY(${(-4 * 34 * u * (1 - u)).toFixed(2)}px) rotate(${(-360 * turn * face).toFixed(1)}deg)` };
      }),
      { duration: 760, delay: 90 }
    );
    svg.animate(
      [
        { translate: '0 0' },
        { translate: '0 2.2px', offset: 0.07, easing: 'ease-out' },
        { translate: '0 -3px', offset: 0.17 },
        { translate: '0 0', offset: 0.3 },
        { translate: '0 0', offset: 0.735, easing: 'ease-out' },
        { translate: '0 2.8px', offset: 0.79 },
        { translate: '0 -1.2px', offset: 0.9 },
        { translate: '0 0' },
      ],
      { duration: 1150 }
    );
    flying.onfinish = flying.oncancel = () => (flying = null);
    setTimeout(here, 870);
  };
  // for as long as it's leaned on. A tap's over before any of this starts
  let letGo = null;
  const honk = (e) => {
    if (e.button) return;
    e.stopPropagation(); // (the paper under it isn't what was pressed)
    known = true;
    letGo?.();
    const hush = (kind === 'van' ? parp : meep)();
    if (!prefs.reduced) (kind === 'van' ? kickflip : hop)();
    let shaking = [];
    const lean = setTimeout(() => {
      if (prefs.reduced) return;
      const on = { iterations: Infinity };
      shaking = [
        svg.animate([{ translate: '0 0' }, { translate: '0.7px -1px' }, { translate: '-0.6px 0' }, { translate: '0.3px -0.7px' }, { translate: '0 0' }], { duration: 130, ...on }),
        beep.animate([{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }], { duration: 260, ...on }),
      ];
    }, 480);
    const flat = setTimeout(() => letGo?.(true), LEAN);
    const leave = () => letGo?.();
    const ends = [[window, 'pointerup'], [window, 'pointercancel'], [window, 'blur'], [el, 'pointerleave'], [document, 'visibilitychange']];
    letGo = (empty = false) => {
      letGo = null;
      hush(empty === true);
      clearTimeout(lean);
      clearTimeout(flat);
      shaking.forEach((a) => a.cancel());
      ends.forEach(([on, name]) => on.removeEventListener(name, leave));
    };
    ends.forEach(([on, name]) => on.addEventListener(name, leave));
  };
  if (play) {
    el.classList.add('is-toy');
    el.addEventListener('pointerenter', rev);
    el.addEventListener('pointerdown', honk);
    el.addEventListener('contextmenu', (e) => letGo && e.preventDefault()); // (a long press, on a phone)
  }
  const hint = (dt) => {
    restFor = on && Math.abs(state.v) < 4 ? restFor + dt : 0;
    if (restFor < (winks ? 7 : 1.8)) return;
    restFor = 0;
    if (++winks >= (kind === 'van' ? 1 : 3)) known = true;
    wink();
    rattle();
    setTimeout(here, 240);
  };

  const tick = (time, deltaMs) => {
    if (document.hidden) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    place(dt, on);
    if (!known) hint(dt);
  };
  const io = new IntersectionObserver(([e]) => (on = e.isIntersecting));
  io.observe(host);
  gsap.ticker.add(tick);
  place(0);

  const stop = () => {
    letGo?.();
    io.disconnect();
    gsap.ticker.remove(tick);
    el.remove();
    host.querySelectorAll('.car-puff').forEach((d) => d.remove());
  };
  stop.state = state;
  return stop;
}
