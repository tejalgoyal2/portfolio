// The car in Let's talk: the little rally car
// (scripts/models/car-display.glb, packed by scripts/models/bake.mjs into models/car.bin) on a road along the bottom of the red
// finale. It drives in from the left the first time the section comes into
// view — pulling away fast, a long easy roll to a stop — then idles with a
// small engine shiver, and rolls a little with the page's scroll. Point at it
// and it stops, flashes its headlights twice, and a pen note says where it's
// headed (src/data/site.js switches the note to a link once the game is live).
//
// Its own small canvas, the width of the road and only as tall as the car: a
// second, tiny WebGL view (one shared canvas round both the cube and the car
// would have to span most of the screen down here), with the cube's own small
// renderer (solid.js). Drawn from the shared gsap.ticker, only while the road is on screen.
// Reduced motion: it's parked in its spot; the headlights still wink.
import { gsap } from 'gsap';
import { prefs } from '../life/prefs';
import { scroll } from '../life/scroll';
import { found } from '../life/discover';
import modelUrl from './models/car.bin?url';
import { linear, rows, tilted } from './maths';
import { createSolid, readModel } from './solid';

const HEADLIGHT = linear('#fff1c2');

// one unit is one CSS pixel, seen square on from a long way off: the canvas is the road's
// width and the car's height. A part is turned about its own middle (`mid`), then the whole
// car stands where it is on the road
const VS = `
in vec4 xyz;in vec3 dir;
uniform float scale;uniform vec3 mid,lift,at,view;uniform mat3 part,stand;uniform float big;
out vec3 n;flat out int m;
void main(){
  m=int(xyz.w);n=stand*(part*dir);
  vec3 v=stand*((part*(xyz.xyz*scale-mid)+mid+lift)*big)+at;
  gl_Position=vec4(v.x/view.x*2.-1.,v.y/view.y*2.-1.,-v.z/view.z,1.);
}`;
const FS = `
in vec3 n;flat in int m;out vec4 c;
uniform vec4 look[16];uniform vec4 shine[16];uniform vec3 beam;
void main(){
  vec3 N=normalize(gl_FrontFacing?n:-n);
  c=ink(lit(look[m].rgb,look[m].a,shine[m].a,shine[m].rgb+(m==LAMP?beam:vec3(0.)),N,vec3(0.,0.,1.)));
}`;
const STILL = rows([0, 0, 0, 1]);

export async function startCarStage({ road, canvas, hit, note, beam }) {
  const model = await readModel(modelUrl).catch(() => null);
  const solid =
    model &&
    createSolid(canvas, {
      model,
      vs: VS,
      fs: FS.replace('LAMP', model.lamps[0]),
      lights: { sky: ['#fffaf0', 1.9], ground: '#5a2a24', lamps: [['#fff6ea', 1.6, [-0.4, 1, 0.8]]] },
      setUp(gl, p) {
        gl.uniform4fv(p.u('look'), model.materials.flatMap(([r, g, b, metal]) => [r, g, b, metal]));
        gl.uniform4fv(p.u('shine'), model.materials.flatMap(([, , , , rough, r, g, b]) => [r, g, b, rough]));
      },
    });
  if (!solid) return null;
  await solid.ready;

  // a three-quarter view: turned a touch towards you, seen a little from above
  const stand = rows(tilted(0.26, -0.38));
  const size = { x: model.size[0], y: model.size[1] };
  const [body, ...wheels] = model.parts;

  let W = 1;
  let H = 1;
  let scale = 1;
  let sinceDraw = 0;
  let placedAt = NaN; // where the car's hit box, note and beam were last put
  const resize = () => {
    placedAt = NaN;
    W = road.clientWidth;
    const len = W < 720 ? 150 : 230; // the car's length on screen
    scale = len / size.x;
    H = Math.ceil(size.y * scale * 1.5 + 16);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    solid.size(Math.floor(W * dpr), Math.floor(H * dpr));
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
  };
  resize();
  window.addEventListener('resize', resize);

  // where it is (px along the road), how fast, and what it's doing
  const parkAt = () => (W < 720 ? W * 0.34 : W * 0.2);
  let x = prefs.reduced ? parkAt() : -size.x * scale;
  let v = 0;
  let spin = 0;
  let hovering = false;
  let arrived = prefs.reduced;
  let t = 0;
  let flashT = -1;
  let shiver = 0; // the body's own small moves: up, and tipped
  let tip = 0;
  let glow = 0;
  let on = false;

  const io = new IntersectionObserver(([e]) => {
    on = e.isIntersecting;
    // the first time the road comes into view, it drives in
    if (on && !arrived) arrived = true;
  });
  io.observe(road);

  const flash = () => (flashT = 0);
  const showNote = (show) => note?.classList.toggle('is-on', show);
  let hideNote = 0;
  const onEnter = () => {
    found('car');
    hovering = true;
    clearTimeout(hideNote);
    showNote(true);
    flash();
  };
  const onLeave = () => {
    hovering = false;
    clearTimeout(hideNote);
    hideNote = setTimeout(() => showNote(false), 1400);
  };
  hit.addEventListener('pointerenter', onEnter);
  hit.addEventListener('pointerleave', onLeave);
  hit.addEventListener('focus', onEnter);
  hit.addEventListener('blur', onLeave);
  hit.addEventListener('click', flash);

  const place = () => {
    const len = size.x * scale;
    hit.style.transform = `translate3d(${(x - len * 0.55).toFixed(1)}px,0,0)`;
    hit.style.width = `${(len * 1.1).toFixed(0)}px`;
    if (note) note.style.transform = `translate3d(${(x - len * 0.2).toFixed(1)}px,0,0)`;
    if (beam) beam.style.transform = `translate3d(${(x + len * 0.42).toFixed(1)}px,0,0)`;
  };

  const tick = (time, deltaMs) => {
    if (!on || document.hidden) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    t += dt;
    const goal = arrived ? parkAt() + (hovering || prefs.reduced ? 0 : Math.max(-70, Math.min(70, scroll.v * 0.06))) : -size.x * scale;
    if (prefs.reduced) {
      x = goal;
      v = 0;
    } else {
      // a soft spring: pulls away quickly, a long easy roll to a stop; holds still while you point at it
      const k = hovering ? 40 : 9;
      v += (k * (goal - x) - 2 * 0.92 * Math.sqrt(k) * v) * dt;
      x += v * dt;
    }
    spin -= (v * dt) / (0.42 * scale);
    // the engine idling: a small shiver of the body; a squat as it pulls away, a dip as it brakes
    shiver = prefs.reduced || hovering ? 0 : Math.sin(t * 38) * 0.006 + Math.sin(t * 11) * 0.004;
    tip += (Math.max(-0.06, Math.min(0.06, -v * 0.00018)) - tip) * Math.min(1, dt * 8);
    // the headlights: two winks
    if (flashT >= 0) {
      flashT += dt;
      const p = flashT / 0.7;
      const k = p >= 1 ? 0 : Math.max(0, Math.sin(p * Math.PI * 4)) ** 0.6;
      glow = k * 2.4;
      beam?.style.setProperty('--on', k.toFixed(3));
      if (p >= 1) flashT = -1;
    }
    // parked and only idling: the shiver reads the same at 30 fps, for half the draws
    sinceDraw += dt;
    const parked = Math.abs(v) < 0.5 && Math.abs(goal - x) < 0.5 && flashT < 0;
    if (parked && sinceDraw < 1 / 30 - 0.002) return;
    sinceDraw = 0;
    if (!(Math.abs(x - placedAt) <= 0.05)) {
      placedAt = x;
      place();
    }
    draw();
  };
  const draw = () => {
    if (!solid.alive()) return;
    solid.begin({ at: [x, 12, 0] /* wheels on the road: a few px in from the canvas's foot */, view: [W, H, 2000], big: scale, stand, mid: [0, 0, 0], lift: [0, shiver, 0], part: rows(tilted(0, 0, tip)), beam: HEADLIGHT.map((c) => c * glow) });
    solid.draw(body);
    for (const w of wheels) {
      solid.set({ mid: w.at, lift: [0, 0, 0], part: spin ? rows(tilted(0, 0, spin)) : STILL });
      solid.draw(w);
    }
  };
  solid.whenBack(draw);
  gsap.ticker.add(tick);
  place();
  draw();
  canvas.classList.add('is-ready');

  return () => {
    gsap.ticker.remove(tick);
    io.disconnect();
    clearTimeout(hideNote);
    window.removeEventListener('resize', resize);
    hit.removeEventListener('pointerenter', onEnter);
    hit.removeEventListener('pointerleave', onLeave);
    hit.removeEventListener('focus', onEnter);
    hit.removeEventListener('blur', onLeave);
    hit.removeEventListener('click', flash);
    solid.drop();
  };
}
