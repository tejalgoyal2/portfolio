// Draws the logical cube (src/cube) as a stickerless speedcube: 27 cubies of
// solid coloured plastic, one mesh drawn 27 times, one layer turning at a time.
//
// Each cubie is the rounded cube modelled in Blender (scripts/blender/cubie.py,
// packed by scripts/models/bake.mjs into models/cubie.bin). It carries no stickers
// and no black body: the shader colours every face of every cubie by where that cubie
// belongs, the classic colour on a face that's on the outside of the solved cube, a
// soft warm core colour on the faces that only show inside a turn, picked per fragment
// from the face's own normal, so the colour seams fall exactly on the middle of each
// rounded edge, like moulded tiles. Each of the six centre pieces carries one of the
// site's pencil icons debossed into its face, the way a speedcube's centre cap carries
// its logo; they turn with their face. A hairline gap between cubies keeps every twist
// legible. Matte plastic under soft light. Over the dark grounds a warm edge light
// fades up so the silhouette never sinks into the ink.
import { FACE_AXIS, moveQuarterTurns, faceOfNormal } from '../cube/model';
import modelUrl from './models/cubie.bin?url';
import pencil from '../life/icons/pencil.svg?raw';
import lightbulb from '../life/icons/lightbulb.svg?raw';
import code from '../life/icons/code.svg?raw';
import database from '../life/icons/database.svg?raw';
import sparkles from '../life/icons/sparkles.svg?raw';
import rocket from '../life/icons/rocket.svg?raw';
import { about, linear, rows } from './maths';
import { createSolid, readModel } from './solid';

const SPACING = 1.03; // cubie pitch: a 1.0 cubie leaves a hairline gap
/** Half the cube's outer size in model units. */
export const CUBE_HALF = SPACING + 0.5;
/** Radius that contains the cube at any orientation (its corner), in model units. */
export const CUBE_REACH = Math.sqrt(3) * CUBE_HALF;

// sRGB: saturated, slightly warm moulded plastics, tuned to sit with the press palette
// (the white is warm, the red is close to the press red). A colour to a side, and the icon
// on its middle: +x −x +y −y +z −z (R L U D F B)
const SIDES = [
  ['#de2a2b', sparkles],
  ['#ff7b16', rocket],
  ['#ffcf1f', lightbulb],
  ['#f3eee4', pencil],
  ['#12a153', code],
  ['#1b5fd1', database],
];
const CORE = '#ddd5c7'; // the inner faces, seen only mid-turn
const EDGE = '#f4e7d2';
const ICON_PX = 160;
const FOV = 13; // a long lens: little perspective, so the cube reads crisp and flat-faced

/** The six icons side by side, as one picture. */
async function iconStrip() {
  const inside = SIDES.map(([, svg], i) => `<g transform="translate(${i * 24})">${svg.replace(/^[^]*?<svg[^>]*>|<\/svg>[^]*$/g, '')}</g>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ICON_PX * 6}" height="${ICON_PX}" viewBox="0 0 144 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inside.replace(/currentColor/g, '#fff')}</svg>`;
  const img = Object.assign(new Image(), { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` });
  await img.decode();
  return img;
}

// `own` is where this cubie belongs, and own1 to 3 how it stands now: a turn, a row at a
// time, and a place. The page is measured in CSS pixels, and `eye` is as far off as makes
// one of them one pixel at z = 0; `crop` is the part of it this canvas is
const VS = `
in vec4 xyz;in vec3 dir;in vec3 own;in vec4 own1,own2,own3;
uniform float scale,eye,near;uniform vec3 at,size;uniform mat3 turn;uniform vec4 crop;
out vec3 n,o,on,look;flat out vec3 home;
void main(){
  vec3 p=xyz.xyz*scale;o=p;on=dir;home=own;
  mat3 own_=mat3(own1.xyz,own2.xyz,own3.xyz);
  vec3 q=p*own_+vec3(own1.w,own2.w,own3.w);
  n=turn*((dir*own_)/size);
  vec3 v=turn*(q*size)+at;look=vec3(-v.xy,eye-v.z);
  float w=eye-v.z,a=eye/near;
  gl_Position=vec4((v.xy*eye+crop.xy*w)*crop.zw,a*w+near-eye*a,w);
}`;
const FS = `
in vec3 n,o,on,look;flat in vec3 home;out vec4 c;
uniform mat3 up3,down3;uniform vec3 core,warm;uniform float edge;uniform sampler2D icons;
void main(){
  vec3 a=abs(on);int k=a.x>=a.y&&a.x>=a.z?0:a.y>=a.z?1:2;bool pos=on[k]>0.;
  bool outer=home[k]==(pos?1.:-1.);
  vec3 base=outer?(pos?up3[k]:down3[k]):core;
  if(outer&&dot(home,home)==1.){// a middle: its icon, debossed, seen from outside
    vec3 R=k==0?vec3(0.,0.,pos?-1.:1.):k==2&&!pos?vec3(-1.,0.,0.):vec3(1.,0.,0.),U=k==1?vec3(0.,0.,pos?-1.:1.):vec3(0.,1.,0.);
    vec2 uv=vec2(dot(o,R),dot(o,U))/.6+.5;
    if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)base*=1.-.342*texture(icons,vec2((uv.x+float(k*2+(pos?0:1)))/6.,1.-uv.y)).a;
  }
  vec3 N=normalize(n),V=normalize(look);float e=1.-clamp(dot(N,V),0.,1.);
  c=ink(lit(base,0.,.5,vec3(0.),N,V)+warm*e*e*e*edge*.5);
}`;

/** Turn progress: eases in and out (quintic smootherstep), so turns never snap or rattle. */
export function turnCurve(p) {
  if (p >= 1) return 1;
  if (p <= 0) return 0;
  return p * p * p * (p * (p * 6 - 15) + 10);
}

const past = (c) => (p) => (p >= 1 ? 1 : p <= 0 ? 0 : 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2);
/**
 * A turn while it's hurrying: no ease-in at all (it's already moving) and a
 * little past and back at the end, so a run of quick turns flows into each
 * other like jelly instead of stopping dead at every quarter.
 */
export const rushCurve = past(1.15);
/** A turn you made: quick, and it clicks home: a touch past, and back. */
export const snapCurve = past(1.5);

export async function createCubeView(canvas, director) {
  const [model, icons] = await Promise.all([readModel(modelUrl), iconStrip()]);
  const own = new Float32Array(27 * 15); // each cubie: where it belongs, then how it stands
  const colour = SIDES.map(([hex]) => linear(hex));
  let buffer = null;
  let fresh = true; // the cubies have moved since the card last heard
  const solid = createSolid(canvas, {
    model,
    vs: VS,
    fs: FS,
    // bright, even studio light: crisp plastic, no deep shadowy sides. A big warm sky with
    // a light floor bounce, a modest key, a generous fill
    lights: { sky: ['#fffaf0', 2], ground: '#c4baac', lamps: [['#fffaf2', 1.25, [-0.45, 0.8, 0.6]], ['#f1ece4', 1.05, [0.8, -0.2, 0.55]]] },
    setUp(gl, p) {
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, own.byteLength, gl.DYNAMIC_DRAW);
      [3, 4, 4, 4].forEach((n, i) => {
        gl.enableVertexAttribArray(2 + i);
        gl.vertexAttribPointer(2 + i, n, gl.FLOAT, false, 60, [0, 12, 28, 44][i]);
        gl.vertexAttribDivisor(2 + i, 1);
      });
      gl.uniformMatrix3fv(p.u('up3'), false, [colour[0], colour[2], colour[4]].flat());
      gl.uniformMatrix3fv(p.u('down3'), false, [colour[1], colour[3], colour[5]].flat());
      gl.uniform3fv(p.u('core'), linear(CORE));
      gl.uniform3fv(p.u('warm'), linear(EDGE));
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, icons);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      fresh = true;
    },
  });
  if (!solid) return null;
  await solid.ready;

  // how it stands: where (CSS px from the middle of the screen, y up), how big, which way round
  const pose = { x: 0, y: 0, size: [1, 1, 1], turn: [0, 0, 0, 1] };
  let turn = rows(pose.turn);
  let layerFor = null;
  let layer = new Set();

  /** The cubies, where the director has them. */
  const update = () => {
    const a = director.active;
    if (a !== layerFor) {
      layerFor = a;
      layer = new Set(a ? director.state.layer(a.move.face) : []);
    }
    let L = null;
    if (a) {
      const curve = a.kind === 'visitor' ? snapCurve : a.duration < 0.16 ? rushCurve : turnCurve;
      const axis = [0, 0, 0];
      axis[FACE_AXIS[a.move.face].axis] = 1;
      L = rows(about(axis, ((moveQuarterTurns(a.move) * Math.PI) / 2) * curve(director.progress)));
    }
    for (const c of director.state.cubies) {
      const o = c.id * 15;
      own.set(c.home, o);
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 4; k++) {
          const of = (row) => (k < 3 ? c.rot[row * 3 + k] : c.pos[row] * SPACING);
          own[o + 3 + r * 4 + k] = L && layer.has(c.id) ? L[r * 3] * of(0) + L[r * 3 + 1] * of(1) + L[r * 3 + 2] * of(2) : of(r);
        }
    }
    fresh = true;
  };
  update();

  let vw = 1;
  let vh = 1;
  let eye = 1;
  let crop = { x: 0, y: 0, side: 1 };

  return {
    pose,
    solid,
    /** How far off it's seen from. */
    get eye() {
      return eye;
    },
    resize(w, h) {
      vw = w;
      vh = h;
      eye = h / 2 / Math.tan((FOV * Math.PI) / 360);
    },
    /** The part of the screen this canvas is: a square, `side` across. */
    setCrop(x, y, side) {
      crop = { x, y, side };
    },
    update,
    draw(edge) {
      if (!solid.alive()) return;
      const { gl } = solid;
      if (fresh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, own);
        fresh = false;
      }
      turn = rows(pose.turn);
      const { x, y, side } = crop;
      solid.begin({ eye, near: CUBE_REACH * Math.max(...pose.size) * 1.02, at: [pose.x, pose.y, 0], size: pose.size, turn, edge, crop: [vw / 2 - x - side / 2, side / 2 + y - vh / 2, 2 / side, 2 / side] });
      solid.draw(model.parts[0], 27);
      solid.end();
    },
    /** The face under a point on the screen, or null if there's no cube there. */
    pick(x, y) {
      if (pose.size[0] < 0.01) return null;
      const m = rows(pose.turn);
      const [ox, oy, oz] = [-pose.x, -pose.y, eye];
      const [dx, dy, dz] = [x - vw / 2, vh / 2 - y, -eye];
      // the same line, as the cube sees it
      const from = [0, 1, 2].map((i) => (m[i] * ox + m[3 + i] * oy + m[6 + i] * oz) / pose.size[i]);
      const way = [0, 1, 2].map((i) => (m[i] * dx + m[3 + i] * dy + m[6 + i] * dz) / pose.size[i]);
      let [enter, leave, side] = [-Infinity, Infinity, 0];
      for (let i = 0; i < 3; i++) {
        const [a, b] = [(-CUBE_HALF - from[i]) / way[i], (CUBE_HALF - from[i]) / way[i]];
        if (Math.min(a, b) > enter) [enter, side] = [Math.min(a, b), i];
        leave = Math.min(leave, Math.max(a, b));
      }
      if (!(enter < leave)) return null;
      const n = [0, 0, 0];
      n[side] = -Math.sign(way[side]);
      return faceOfNormal(n);
    },
    dispose: () => solid.drop(),
  };
}
