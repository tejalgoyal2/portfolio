// The certificates as a crossword you can walk round: real blocks, real light,
// one word per certificate (src/certs/lattice.js decides where each one goes).
//
// - It builds itself as you scroll to it, oldest certificate first, and comes
//   apart again as you scroll back.
// - Drag to look round it. It only turns as far as the words still read the
//   right way: across and down from the front, into the page from the side.
// - Pick a word and it slides out of the sculpture towards you, and the view
//   swings round to read it flat.
// - knock() drops the lot on the floor: every block falls, bounces and shoves
//   its neighbours, then they all climb back to where they belong.
//
// Certificates still in progress are drawn see-through, with a dashed edge.
// Two draw calls: one for the solid blocks, one for the see-through ones, the
// letters cut from one small atlas in the shader. Drawn from the shared
// gsap.ticker, only while it's on screen. Reduced motion: it's simply there,
// it still turns when you drag it, and a picked word is shown straight away.
import {
  CanvasTexture,
  Color,
  DirectionalLight,
  Euler,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  VSMShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  Scene,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { Spring, clamp, damp, hash, lerp, smoothstep } from '../life/spring';
import { onPrefsChange, prefs } from '../life/prefs';
import { clack } from '../life/sound';
import { buildLattice } from './lattice';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const COLS = 8;
const ROWS = 5;
const DEG = Math.PI / 180;
const REST = { az: 38 * DEG, el: 21 * DEG };
const TURN = { az: [-14 * DEG, 104 * DEG], el: [-6 * DEG, 58 * DEG] };
const FOV = 24;
const JOINT = { color: '#f6ead6', ink: '#1d1611' }; // where two words share a letter
const FALL = 1.75; // seconds on the floor before they climb back
const CLIMB = 1.15;
const ROOM = 6.8; // how far from the middle a fallen block can roll

const backOut = (t) => 1 + 2.3 * (t - 1) ** 3 + 1.3 * (t - 1) ** 2;

function atlas() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S * COLS;
  c.height = S * ROWS;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `${S * 0.78}px Anton, "Arial Narrow", sans-serif`;
  [...GLYPHS].forEach((ch, i) => {
    const m = g.measureText(ch);
    const x = ((i % COLS) + 0.5) * S;
    const y = (Math.floor(i / COLS) + 0.5) * S + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    g.fillText(ch, x, y);
  });
  const t = new CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

/** The standard material, plus a letter on each upright face and a fade towards the paper. */
function blockMaterial(map, paper, ghost) {
  const mat = new MeshStandardMaterial({ roughness: 0.38, metalness: 0, envMapIntensity: 0.24, transparent: ghost, depthWrite: !ghost });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGlyphs = { value: map };
    s.uniforms.uPaper = { value: paper };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aGlyph; attribute vec3 aInk; attribute float aFade;
        varying vec3 vAt; varying float vGlyph; varying vec3 vInk; varying float vFade;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAt = position; vGlyph = aGlyph; vInk = aInk; vFade = aFade;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uGlyphs; uniform vec3 uPaper;
        varying vec3 vAt; varying float vGlyph; varying vec3 vInk; varying float vFade;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 far = abs(vAt);
        bool top = far.y > max(far.x, far.z);
        vec2 on = top ? vAt.xz : far.x > far.z ? vec2(-sign(vAt.x) * vAt.z, vAt.y) : vec2(sign(vAt.z) * vAt.x, vAt.y);
        vec2 cell = clamp(on * 1.08 + 0.5, 0.02, 0.98);
        float n = floor(vGlyph + 0.5);
        vec2 at = vec2(mod(n, ${COLS}.0) + cell.x, ${ROWS}.0 - 1.0 - floor(n / ${COLS}.0) + cell.y) / vec2(${COLS}.0, ${ROWS}.0);
        float letter = textureGrad(uGlyphs, at, dFdx(on) / vec2(${COLS}.0, ${ROWS}.0), dFdy(on) / vec2(${COLS}.0, ${ROWS}.0)).r;
        if (top || max(abs(on.x), abs(on.y)) > 0.4) letter = 0.0;
        ${ghost
          ? `vec2 rim = abs(on);
        float edge = smoothstep(0.405, 0.42, max(rim.x, rim.y));
        float along = rim.x > rim.y ? on.y : on.x;
        edge *= step(0.42, fract(along * 5.0 + 0.21));
        diffuseColor.a = max(0.09, max(edge * 0.8, letter * 0.78));`
          : 'diffuseColor.rgb = mix(diffuseColor.rgb, vInk, letter);'}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        ${ghost ? 'gl_FragColor.a *= 1.0 - vFade * 0.75;' : 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uPaper, vFade);'}`);
  };
  mat.customProgramCacheKey = () => (ghost ? 'cert-ghost' : 'cert-solid');
  return mat;
}

/**
 * @param {{ canvas: HTMLCanvasElement, stage: HTMLElement, certs: {word:string, solid:boolean, color:string, ink:string}[],
 *   onSelect: (i:number|null)=>void, onHover: (i:number|null)=>void }} o
 */
export async function startCertStage({ canvas, stage, certs, onSelect, onHover }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false });
  } catch {
    return null;
  }
  try {
    await document.fonts.load('100px Anton', GLYPHS);
  } catch {
    /* the stand-in face, then */
  }
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;

  const plan = buildLattice(certs.map((c) => c.word));
  const mid = plan.min.map((v, k) => (v + plan.max[k]) / 2);
  const lo = new Vector3(...plan.min.map((v, k) => v - mid[k]));
  const hi = new Vector3(...plan.max.map((v, k) => v - mid[k]));
  const floorY = lo.y - 0.47;
  const total = plan.cells.length;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.05);
  scene.environment = env.texture;
  scene.add(new HemisphereLight('#ffffff', '#cfa67c', 0.5));
  const sun = new DirectionalLight('#fff4e2', 0.95);
  sun.position.set(7, 17, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 7;
  sun.shadow.blurSamples = 16;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 50 });
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(80, 80), new ShadowMaterial({ color: '#4a2c17', opacity: 0.24 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY - 0.02;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- the blocks: one state each, drawn through two instanced meshes
  const blocks = plan.cells.map((c, i) => {
    const done = c.words.filter((w) => certs[w].solid);
    const solid = done.length > 0;
    const look = done.length > 1 ? JOINT : certs[solid ? done[0] : c.words[0]];
    const home = new Vector3(c.at[0] - mid[0], c.at[1] - mid[1], c.at[2] - mid[2]);
    // where it flies in from: outwards and up, each a little differently
    const from = home.clone().multiplyScalar(1.7 + hash(i) * 0.9);
    from.y += 5 + hash(i + 40) * 6;
    return {
      ...c,
      solid,
      look,
      home,
      from,
      twist: new Quaternion().setFromEuler(new Euler(hash(i + 7) * 5 - 2.5, hash(i + 17) * 5 - 2.5, hash(i + 27) * 5 - 2.5)),
      pos: home.clone(),
      rot: new Quaternion(),
      size: 1,
      fade: 0,
      swell: 0,
      loose: { p: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3() },
    };
  });
  const paper = new Vector3(0.961, 0.941, 0.906);
  const map = atlas();
  const geometry = new RoundedBoxGeometry(0.95, 0.95, 0.95, 3, 0.09);
  const meshes = [true, false].map((solid) => {
    const mine = blocks.filter((b) => b.solid === solid);
    if (!mine.length) return null;
    const g = geometry.clone();
    const ink = new Color();
    g.setAttribute('aGlyph', new InstancedBufferAttribute(new Float32Array(mine.map((b) => Math.max(0, GLYPHS.indexOf(b.ch)))), 1));
    g.setAttribute('aInk', new InstancedBufferAttribute(new Float32Array(mine.flatMap((b) => ink.set(b.look.ink).toArray())), 3));
    g.setAttribute('aFade', new InstancedBufferAttribute(new Float32Array(mine.length), 1));
    const mesh = new InstancedMesh(g, blockMaterial(map, paper, !solid), mine.length);
    mine.forEach((b, i) => mesh.setColorAt(i, ink.set(b.look.color)));
    mesh.castShadow = mesh.receiveShadow = solid;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, blocks: mine };
  }).filter(Boolean);

  // ---- the view
  const camera = new PerspectiveCamera(FOV, 1, 1, 200);
  const view = {
    az: new Spring(REST.az, 1, 0.92),
    el: new Spring(REST.el, 1, 0.95),
    x: new Spring(0, 1, 1),
    y: new Spring(0, 1, 1),
    z: new Spring(0, 1, 1),
    dist: new Spring(60, 1, 1),
  };
  let W = 1;
  let H = 1;
  let dirty = true;
  let picked = null;
  let pointed = null;
  let own = { ...REST }; // the angle you left it at
  const slide = plan.words.map(() => new Spring(0, 0.85, 0.82));
  const push = plan.words.map((w) =>
    w.axis === 'z' ? new Vector3(hi.x + 3, 0, 0) : new Vector3(0, 0, hi.z + 3)
  );
  const middle = plan.words.map((w) => {
    const ends = [w.cells[0], w.cells[w.cells.length - 1]].map((o) => blocks[o].home);
    return ends[0].clone().add(ends[1]).multiplyScalar(0.5);
  });

  const tanV = Math.tan((FOV / 2) * DEG);
  /** How far back to stand so a box this wide and tall fits. */
  const back = (w, h) => Math.max(h / 2 / tanV, w / 2 / (tanV * camera.aspect));
  const aim = () => {
    if (picked === null) {
      view.az.target = own.az;
      view.el.target = own.el;
      view.x.target = 0;
      view.y.target = -0.3;
      view.z.target = 0;
      const s = hi.clone().sub(lo).addScalar(1);
      // as wide as it gets at the resting angle, and room for its shadow
      view.dist.target = back(s.x * 0.72 + s.z * 0.56, s.y + (s.x + s.z) * 0.22) + s.length() * 0.16;
    } else {
      const { axis, cells } = plan.words[picked];
      const at = middle[picked];
      const n = cells.length;
      view.az.target = axis === 'z' ? 82 * DEG : 9 * DEG;
      view.el.target = 7 * DEG;
      view.x.target = axis === 'z' ? push[picked].x : at.x;
      view.y.target = at.y - (axis === 'y' ? 0.6 : 0.4);
      view.z.target = axis === 'z' ? at.z : push[picked].z;
      view.dist.target = axis === 'y' ? back(6, n + 3.4) : back(n + 1.6, 7);
    }
    if (prefs.reduced) Object.values(view).forEach((s) => s.snap(s.target));
    dirty = true;
  };
  const resize = () => {
    W = Math.max(1, canvas.clientWidth);
    H = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    aim();
  };
  resize();
  view.dist.snap(view.dist.target);
  const sized = new ResizeObserver(resize);
  sized.observe(canvas);

  // ---- picking
  const ray = new Raycaster();
  const ndc = new Vector2();
  const wordAt = (x, y) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, camera);
    let hit = null;
    for (const m of meshes) {
      m.mesh.computeBoundingSphere();
      const h = ray.intersectObject(m.mesh)[0];
      if (h && (!hit || h.distance < hit.distance)) hit = { distance: h.distance, block: m.blocks[h.instanceId] };
    }
    if (!hit) return null;
    const { words } = hit.block;
    // a shared letter belongs to the word you're already on, else to the newer one
    return words.includes(pointed) ? pointed : words[words.length - 1];
  };
  const point = (i) => {
    if (i === pointed) return;
    pointed = i;
    dirty = true;
    onHover(i);
  };
  const select = (i, loud = true) => {
    if (fall) return;
    const next = i === picked ? null : i;
    if (next === picked) return;
    if (loud) clack(0.24);
    picked = next;
    slide.forEach((s, k) => {
      s.target = k === picked ? 1 : 0;
      if (prefs.reduced) s.snap(s.target);
    });
    for (const s of Object.values(view)) s.configure(1, 0.94);
    aim();
    onSelect(picked);
  };

  // ---- the drop
  let fall = null; // { t, thud }
  const knock = () => {
    if (fall || prefs.reduced) return;
    if (picked !== null) select(null, false);
    point(null);
    clack(0.12);
    const side = Math.random() < 0.5 ? 1 : -1;
    blocks.forEach((b) => {
      const l = b.loose;
      l.p.copy(b.pos);
      l.q.copy(b.rot);
      // a shove along the screen, harder the higher up it is
      const lift = (b.home.y - lo.y) / Math.max(1, hi.y - lo.y);
      l.v.set(side * (0.6 + lift * 3.6), 1 + Math.random() * 3.5, -side * (0.4 + lift * 2.4)).multiplyScalar(0.75 + Math.random() * 0.4);
      l.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(9);
    });
    fall = { t: 0 };
  };
  const gap = new Vector3();
  const spin = new Quaternion();
  const axis = new Vector3();
  const tumble = (dt) => {
    const steps = 3;
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const b of blocks) {
        const l = b.loose;
        l.v.y -= 30 * h;
        l.p.addScaledVector(l.v, h);
        if (l.p.y < floorY + 0.5) {
          l.p.y = floorY + 0.5;
          if (l.v.y < 0) l.v.y *= -0.38;
          const drag = Math.exp(-5 * h);
          l.v.x *= drag;
          l.v.z *= drag;
          l.w.multiplyScalar(Math.exp(-7 * h));
        }
        // they stay in the room: an unseen round wall keeps the pile in view
        const out = Math.hypot(l.p.x, l.p.z);
        if (out > ROOM) {
          l.p.x *= ROOM / out;
          l.p.z *= ROOM / out;
          l.v.x *= -0.3;
          l.v.z *= -0.3;
        }
        const rate = l.w.length();
        if (rate > 0.01) l.q.premultiply(spin.setFromAxisAngle(axis.copy(l.w).divideScalar(rate), rate * h));
      }
      for (let i = 0; i < total; i++) {
        for (let j = i + 1; j < total; j++) {
          const a = blocks[i].loose;
          const b = blocks[j].loose;
          gap.subVectors(b.p, a.p);
          const d = gap.length();
          if (d >= 0.98 || d < 1e-4) continue;
          gap.divideScalar(d);
          a.p.addScaledVector(gap, -(0.98 - d) / 2);
          b.p.addScaledVector(gap, (0.98 - d) / 2);
          const closing = a.v.dot(gap) - b.v.dot(gap);
          if (closing > 0) {
            a.v.addScaledVector(gap, -closing * 0.65);
            b.v.addScaledVector(gap, closing * 0.65);
          }
        }
      }
    }
  };

  // ---- hands on
  let drag = null;
  const html = document.documentElement;
  const onDown = (e) => {
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false };
  };
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) {
      if (e.pointerType !== 'touch' && !drag) point(fall ? null : wordAt(e.clientX, e.clientY));
      return;
    }
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < (e.pointerType === 'touch' ? 9 : 5)) return;
      drag.moved = true;
      canvas.setPointerCapture?.(e.pointerId);
      html.classList.add('is-orbiting');
      point(null);
      if (picked !== null) {
        own = { ...REST };
        select(null, false);
      }
      view.az.configure(0.32, 1);
      view.el.configure(0.32, 1);
    }
    own.az = clamp(own.az - (e.clientX - drag.x) * 0.0062, ...TURN.az);
    if (e.pointerType !== 'touch') own.el = clamp(own.el + (e.clientY - drag.y) * 0.005, ...TURN.el);
    drag.x = e.clientX;
    drag.y = e.clientY;
    view.az.target = own.az;
    view.el.target = own.el;
    dirty = true;
  };
  const drop = () => {
    drag = null;
    html.classList.remove('is-orbiting');
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const click = !drag.moved;
    drop();
    if (click) {
      const w = wordAt(e.clientX, e.clientY);
      if (w !== null) select(w);
      else if (picked !== null) select(null);
    }
  };
  const onLeave = () => !drag && point(null);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', drop);

  // ---- every frame
  let on = false;
  const io = new IntersectionObserver(([e]) => {
    on = e.isIntersecting;
    dirty = true;
  });
  io.observe(stage);
  let built = prefs.reduced ? 1 : 0;
  let clock = 0;
  const M = new Matrix4();
  const S = new Vector3();
  const NONE = new Quaternion();
  const goal = new Vector3();

  const frame = (time, deltaMs) => {
    if (!on || document.hidden) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    const still = prefs.reduced;
    if (still && !dirty) return;
    clock += dt;

    // how much of it is up, from how far you've scrolled to it
    const top = stage.getBoundingClientRect().top;
    const vh = window.innerHeight;
    const want = clamp((vh * 0.92 - top) / (vh * 0.72));
    built = still ? 1 : damp(built, want, 5.5, dt);
    if (Math.abs(built - want) < 0.0008) built = want;

    if (fall) {
      fall.t += dt;
      if (fall.t < FALL) tumble(dt);
      else if (fall.t > FALL + CLIMB + 0.7) fall = null;
    }
    for (const s of slide) s.step(dt);
    const lit = picked ?? pointed;
    const span = 0.2;
    for (const b of blocks) {
      const p = clamp((built * (1 + span) - b.order / total) / span);
      const e = p <= 0 ? 0 : p >= 1 ? 1 : backOut(p);
      goal.copy(b.home);
      for (const w of b.words) {
        const s = slide[w].value;
        if (s === 0) continue;
        const { axis: a } = plan.words[w];
        if (a === 'z') goal.x += (push[w].x - b.home.x) * s;
        else goal.z += (push[w].z - b.home.z) * s;
      }
      b.pos.lerpVectors(b.from, goal, e);
      b.rot.copy(b.twist).slerp(NONE, smoothstep(0, 0.9, p));
      if (fall) {
        // still down, or climbing back in the order it was built
        const k = clamp((fall.t - FALL - (b.order / total) * 0.7) / CLIMB);
        const u = k * k * (3 - 2 * k);
        b.pos.lerpVectors(b.loose.p, goal, u);
        b.pos.y += Math.sin(u * Math.PI) * 1.6;
        b.rot.copy(b.loose.q).slerp(NONE, smoothstep(0, 0.8, k));
      }
      const mine = lit === null || b.words.includes(lit);
      const fade = mine ? 0 : picked !== null ? 0.8 : 0.42;
      const swell = lit !== null && mine && picked === null ? 0.07 : 0;
      b.fade = still ? fade : damp(b.fade, fade, 9, dt);
      b.swell = still ? swell : damp(b.swell, swell, 14, dt);
      b.size = smoothstep(0, 0.35, p) * (1 + b.swell);
    }
    for (const { mesh, blocks: mine } of meshes) {
      const fades = mesh.geometry.attributes.aFade;
      mine.forEach((b, i) => {
        mesh.setMatrixAt(i, M.compose(b.pos, b.rot, S.setScalar(Math.max(1e-4, b.size))));
        fades.array[i] = b.fade;
      });
      mesh.instanceMatrix.needsUpdate = true;
      fades.needsUpdate = true;
    }

    for (const s of Object.values(view)) s.step(dt);
    // left alone, it sways a little, so you can see it's solid
    const sway = still || drag ? 0 : picked === null ? 0.085 : 0.03;
    frame.sway = damp(frame.sway || 0, sway, 2, dt);
    const az = view.az.value + Math.sin(clock * 0.42) * frame.sway;
    const el = view.el.value + Math.sin(clock * 0.31 + 1) * frame.sway * 0.3;
    camera.position.set(
      view.x.value + Math.sin(az) * Math.cos(el) * view.dist.value,
      view.y.value + Math.sin(el) * view.dist.value,
      view.z.value + Math.cos(az) * Math.cos(el) * view.dist.value
    );
    camera.lookAt(view.x.value, view.y.value, view.z.value);
    camera.updateMatrixWorld();
    floor.material.opacity = lerp(floor.material.opacity, picked === null ? 0.24 : 0.07, still ? 1 : 1 - Math.exp(-5 * dt));
    renderer.render(scene, camera);
    dirty = false;
  };
  gsap.ticker.add(frame);
  const offPrefs = onPrefsChange(() => {
    built = 1;
    fall = null;
    aim();
  });
  canvas.classList.add('is-ready');

  return {
    select,
    point,
    knock,
    /** For the tests and the curious: what's up, and what's picked. */
    get state() {
      return { built, picked, falling: !!fall, az: view.az.value / DEG, blocks: total };
    },
    stop() {
      gsap.ticker.remove(frame);
      io.disconnect();
      sized.disconnect();
      offPrefs();
      drop();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', drop);
      canvas.classList.remove('is-ready');
      meshes.forEach(({ mesh }) => {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      });
      geometry.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      sun.shadow.dispose();
      map.dispose();
      env.dispose();
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
