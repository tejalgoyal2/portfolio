import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  Group,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  VideoTexture,
  WebGLRenderer,
} from 'three';
import { token } from './colours';
import FEET from './feet.json';

/**
 * The opening, staged on the page itself. There's no picture and no frame: he's
 * been cut out of every frame of the clip (clip.mp4 is his colours on the top
 * half, his outline as a mask on the bottom), so all there is, is him, the paper
 * and the name. The name is blocks of type standing on the page. He perches on
 * it, his breath moves it, and it's printed over him the way a cover line is:
 * paper where he's behind it, ink where he isn't.
 *
 * It's one real 3D scene. He's a fine mesh raised by his own outline, so a move
 * of the camera goes round him. Everything else is drawn here, in the page's own
 * ink: the dots he's printed in, the speed lines, the lightning and the cut.
 *
 * One unit is one CSS pixel at z = 0, where the name is, so with the camera
 * square on it's exactly where the page has it.
 */
export const FPS = 24000 / 1001;
// the frame of the clip each part starts on
export const AT = { click: 3, breath: 12, face: 35, perch: 59, dash: 70, cut: 79, land: 86, drawn: 91, settle: 95, split: 113, last: 150 };
const FOV = 34;
const SLICES = 18; // the blocks of type are this many outlines deep
const GOLD = [1, 0.776, 0.11];

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const out = (t, n = 3) => 1 - (1 - clamp(t)) ** n;
const both = (t) => ((t = clamp(t)), t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Out, a little too far, and back. */
const over = (t, k = 1.5) => ((t = clamp(t)), 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2);
const chance = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const CLIP = `uniform sampler2D clip;
float mask(vec2 p){vec2 q=step(vec2(0),p)*step(p,vec2(1));return smoothstep(.08,.92,texture2D(clip,vec2(p.x,clamp(p.y,.002,.998)*.5)).g)*q.x*q.y;}
vec3 pic(vec2 p){return texture2D(clip,vec2(p.x,.5+clamp(p.y,.002,.998)*.5)).rgb;}`;
// how much of a spot the ink covers, as a dot on a turned screen
const DOTS = `float dots(vec2 p,float cell,float k){vec2 g=mat2(.966,-.259,.259,.966)*p/cell;float r=length(fract(g)-.5),aa=fwidth(g.x)*1.1,w=sqrt(clamp(k,0.,1.))*.76;return smoothstep(w+aa,w-aa,r)*step(.004,k);}`;
const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`;

const HIM_VS = `${CLIP}uniform float relief;varying vec2 u;
void main(){u=uv;float s=0.;
if(relief>.5)for(int i=0;i<20;i++){float a=float(i)*2.4,r=.07*sqrt((float(i)+.5)/20.);s+=mask(uv+vec2(cos(a),sin(a)*1.78)*r);}
gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0,0,s/20.*relief),1.);}`;
const HIM_FS = `${CLIP}${DOTS}uniform vec2 size,plates;uniform vec4 run;uniform float tone,cell,there,drain,flat_,dens;uniform vec3 ink,paper,one;varying vec2 u;
void main(){
float a=mask(u);if(a<.01)discard;
vec2 px=u*size;
// where the clip was cropped he runs out into dots rather than stop at an edge
vec4 e=vec4(px.x,size.x-px.x,size.y-px.y,px.y)/max(run,vec4(.001));
float k=smoothstep(0.,1.,min(min(e.x,e.y),min(e.z,e.w)))*clamp(there*1.7-.7*u.y,0.,1.);
if(flat_>.5){gl_FragColor=vec4(one,a*dots(px,cell*1.15,k*dens));return;}
if(k<.995)a*=dots(px,cell,k);
if(a<.01)discard;
vec2 o=plates/size;vec3 c=vec3(pic(u+o).r,pic(u).g,pic(u-o).b);
float l=dot(c,vec3(.35,.5,.15));
if(tone>0.){// the way a comic shades: dots of ink where it's dark, of paper where it's light
float n=dots(px,cell,clamp(.62-l*1.25,0.,.6)),w=dots(px+cell*.5,cell,clamp((l-.66)*.9,0.,.3));
c=mix(c,mix(mix(c*1.06,ink,n*.8),paper,w*.55),tone);}
c=mix(c,mix(ink,paper,smoothstep(.16,.42,l)),drain);
gl_FragColor=vec4(c,a);}`;

const TYPE_VS = `uniform float wind,clock,sway;uniform vec3 press,his;uniform vec2 big;varying vec2 u,at,on;
void main(){u=uv;vec3 p=position;at=p.xy;
p.x-=wind*(.55+.45*sin(p.x*.012+clock*9.))*(p.y*.012+.6);p.y+=wind*.22*sin(p.x*.016+clock*11.);
p.y-=press.y*exp(-pow((p.x-press.x)/press.z,2.));
p.x+=sway*sin(p.y*.05+clock*40.);
vec4 w=modelMatrix*vec4(p,1.);
// what's behind this spot, seen from the camera: where that is on him
on=(cameraPosition.xy+(w.xy-cameraPosition.xy)*(his.z-cameraPosition.z)/(w.z-cameraPosition.z)-his.xy)/big+.5;
gl_Position=projectionMatrix*viewMatrix*w;}`;
// `cut`: a hair of red along the line, as far as it's got. `turn`: paper where he's behind it, ink where he isn't
const TYPE_FS = `${CLIP}uniform sampler2D t;uniform vec3 c,ink,paper,red,line;uniform float cut,tip,turn;varying vec2 u,at,on;
void main(){float a=texture2D(t,u).a;if(a<.02)discard;vec3 k=c;
if(turn>0.)k=mix(k,mix(ink,paper,mask(on)),turn);
float d=abs(at.y-(line.x+line.y*(at.x-line.z)));k=mix(k,red,cut*step(tip,at.x)*smoothstep(1.9,.8,d));
gl_FragColor=vec4(k,a);}`;

// what's in the air: his breath, the dust when he lands, and his shadow. All of it dots
const AIR_VS = 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const AIR_FS = `${DOTS}${NOISE}uniform vec3 ink;uniform vec4 breath,dust,shade;uniform vec2 age;uniform float cell;varying vec2 p;
void main(){float k=0.;
if(breath.w>0.){vec2 d=p-breath.xy;float x=-d.x-d.y*.25,y=d.y-d.x*.1,s=breath.z;
float n=ns(vec2(x*.011-age.x*3.2,y*.02+age.x))*.65+ns(vec2(x*.03-age.x*6.,y*.045))*.35;
k=exp(-pow(y/(s*.05+x*.24),2.))*smoothstep(0.,s*.06,x)*smoothstep(age.x*s*2.3,age.x*s*1.3,x)*smoothstep(.28,.72,n)*breath.w*.8;}
if(dust.w>0.){vec2 d=(p-dust.xy)/dust.z;float x=abs(d.x),n=ns(vec2(x*7.-age.y*2.,d.y*9.))*.7+ns(d*22.)*.3;
k=max(k,exp(-pow((d.y-.02)/(.03+x*.16),2.))*smoothstep(age.y*2.2,age.y*1.1,x)*smoothstep(.25,.7,n)*dust.w);}
if(shade.w>0.){vec2 d=(p-shade.xy)/vec2(shade.z,shade.z*.13);k=max(k,(1.-smoothstep(.35,1.,length(d)))*shade.w);}
if(k<.004)discard;gl_FragColor=vec4(ink,dots(p,cell,k));}`;

/** Shapes in flat ink, redrawn every frame: `line` is a stroke as wide as it's told at each point. */
class Ink {
  constructor(max, order) {
    this.at = new Float32Array(max * 3);
    this.colour = new Float32Array(max * 3);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.at, 3));
    g.setAttribute('colour', new BufferAttribute(this.colour, 3));
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        side: DoubleSide,
        vertexShader: 'attribute vec3 colour;varying vec3 c;void main(){c=colour;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}',
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.n = 0;
  }
  point(x, y, c) {
    if (this.n * 3 >= this.at.length) return;
    this.at.set([x, y, 0], this.n * 3);
    this.colour.set(c, this.n * 3);
    this.n++;
  }
  line(points, width, c) {
    let was = null;
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)];
      const [bx, by] = points[Math.min(points.length - 1, i + 1)];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const w = width(i / (points.length - 1)) / 2;
      const [nx, ny] = [(-(by - ay) / l) * w, ((bx - ax) / l) * w];
      const now = [x + nx, y + ny, x - nx, y - ny];
      if (was) for (const [px, py] of [was.slice(0, 2), was.slice(2), now.slice(0, 2), was.slice(2), now.slice(2), now.slice(0, 2)]) this.point(px, py, c);
      was = now;
    });
  }
  done() {
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = g.attributes.colour.needsUpdate = true;
    g.setDrawRange(0, this.n);
    this.mesh.visible = this.n > 0;
    this.n = 0;
  }
}

export function createFilm({ canvas, video, name }) {
  const W = document.documentElement.clientWidth; // (less than the window's, where there's a scrollbar)
  const H = window.innerHeight;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // sharp enough for print dots, and never more than 3.2 million pixels to fill
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(3.2e6 / (W * H)))));
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = LinearSRGBColorSpace; // colours go through as they are
  renderer.setClearColor(0, 0);
  const rgb = { ink: token('--ink'), paper: token('--paper'), red: token('--red') };
  const colour = (c) => new Color().setRGB(...c);
  const scene = new Scene();
  const D = H / 2 / Math.tan((FOV / 2) * (Math.PI / 180));
  const camera = new PerspectiveCamera(FOV, W / H, 10, D * 6);
  scene.add(camera);
  const cell = Math.max(5, H / 135);

  const clip = new VideoTexture(video);
  clip.colorSpace = NoColorSpace;
  clip.minFilter = clip.magFilter = LinearFilter;
  clip.generateMipmaps = false;

  // ---- him, and two flat printings of his outline behind him
  const shape = new PlaneGeometry(1, 1, 96, 54);
  const figure = (order, one = null) => {
    const u = {
      clip: { value: clip },
      relief: { value: 0 },
      size: { value: new Vector2(1, 1) },
      plates: { value: new Vector2() },
      run: { value: new Vector4() },
      tone: { value: 0 },
      cell: { value: cell },
      there: { value: 1 },
      drain: { value: 0 },
      flat_: { value: one ? 1 : 0 },
      dens: { value: 0 },
      one: { value: colour(one || rgb.ink) },
      ink: { value: colour(rgb.ink) },
      paper: { value: colour(rgb.paper) },
    };
    const m = new Mesh(shape, new ShaderMaterial({ uniforms: u, vertexShader: HIM_VS, fragmentShader: HIM_FS, side: DoubleSide, transparent: true, depthTest: false }));
    m.u = u;
    m.renderOrder = order;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const echoes = [figure(3, rgb.red), figure(4, GOLD)];
  const him = figure(5);
  const cover = Math.max(W / 16, H / 9);

  // ---- the name as blocks of type: its outline, stacked, red all the way down
  const outline = new CanvasTexture(name.canvas);
  outline.colorSpace = NoColorSpace;
  outline.anisotropy = 8;
  const type = new Group();
  const home = { x: name.x + name.w / 2 - W / 2, y: H / 2 - (name.y + name.h / 2) };
  const perch = { x: name.perch - W / 2, y: H / 2 - (name.base - name.cap) };
  const shared = {
    t: { value: outline },
    clip: { value: clip },
    ink: { value: colour(rgb.ink) },
    paper: { value: colour(rgb.paper) },
    red: { value: colour(rgb.red) },
    line: { value: new Vector3(H / 2 - name.line.y - home.y, -name.line.slope, name.line.x - W / 2 - home.x) },
    his: { value: new Vector3() },
    big: { value: new Vector2(1, 1) },
    cut: { value: 0 },
    tip: { value: 0 },
    wind: { value: 0 },
    clock: { value: 0 },
    sway: { value: 0 },
    press: { value: new Vector3(perch.x - home.x, 0, name.cap * 0.75) },
  };
  const block = new PlaneGeometry(name.w, name.h, 140, 4);
  for (let i = 0; i <= SLICES; i++) {
    const m = new Mesh(
      block,
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        vertexShader: TYPE_VS,
        fragmentShader: TYPE_FS,
        uniforms: { ...shared, turn: { value: 0 }, c: { value: i === SLICES ? colour(rgb.ink) : colour(rgb.red).multiplyScalar(0.55 + (0.45 * i) / SLICES) } },
      })
    );
    m.renderOrder = 10 + i;
    type.add(m);
  }
  scene.add(type);
  const front = type.children[SLICES].material.uniforms;
  const stand = (depth) =>
    type.children.forEach((m, i) => {
      m.position.z = -depth * (1 - i / SLICES);
      m.visible = i === SLICES || depth > 0.5;
    });

  // ---- what's drawn on the glass: these sit in front of the camera, in pixels from its middle
  const glass = new Group();
  glass.position.z = -D;
  camera.add(glass);
  const sheet = (order, vertexShader, fragmentShader, uniforms) => {
    const m = new Mesh(new PlaneGeometry(W * 1.1, H * 1.1), new ShaderMaterial({ transparent: true, depthTest: false, vertexShader, fragmentShader, uniforms }));
    m.renderOrder = order;
    glass.add(m);
    return m;
  };
  const dark = sheet(0, AIR_VS, 'uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}', { ink: { value: colour(rgb.ink) } });
  const air = { ink: { value: colour(rgb.ink) }, breath: { value: new Vector4() }, dust: { value: new Vector4() }, shade: { value: new Vector4() }, age: { value: new Vector2() }, cell: { value: cell } };
  const sky = sheet(2, AIR_VS, AIR_FS, air);
  const under = new Ink(6000, 1);
  const above = new Ink(12000, 40);
  glass.add(under.mesh, above.mesh);

  /** Lines rushing in on a point, the way manga has you look somewhere. */
  const rush = (n, x, y, open, amount, c = rgb.ink) => {
    const far = Math.hypot(W, H) * 0.75;
    const many = Math.round(90 * amount);
    for (let i = 0; i < many; i++) {
      const r = (k) => chance(n * 31 + i * 7.3 + k);
      const a = ((i + r(1)) / many) * Math.PI * 2;
      const from = open * (1 + r(2) * 0.7);
      const w = mix(3, 17, r(3) ** 2) * amount;
      under.line(
        [
          [x + Math.cos(a) * from * 1.25, y + Math.sin(a) * from],
          [x + Math.cos(a) * far, y + Math.sin(a) * far],
        ],
        (t) => t * w,
        c
      );
    }
  };
  /** Lightning, as it's inked: a black edge, gold, and paper down the middle. */
  const bolt = (seed, a, b, w, jag, forks = 2) => {
    const pts = [a];
    const steps = Math.max(5, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (w * 5 + 14)));
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy) || 1;
    for (let i = 1; i < steps; i++) {
      const k = (i + (chance(seed + i) - 0.5) * 0.7) / steps;
      const off = (chance(seed * 1.7 + i * 3.1) - 0.5) * 2 * jag * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (i % 2 ? 1 : -0.7);
      pts.push([a[0] + dx * k - (dy / l) * off, a[1] + dy * k + (dx / l) * off]);
    }
    pts.push(b);
    const thin = (t) => (1 - t) ** 0.7 * (0.75 + 0.25 * Math.sin(t * 40));
    for (let i = 0; i < forks; i++) {
      const s = pts[1 + Math.floor(chance(seed + 40 + i) * (pts.length - 2))];
      const a2 = Math.atan2(dy, dx) + (chance(seed + 50 + i) - 0.5) * 2.2;
      const len = l * (0.12 + chance(seed + 60 + i) * 0.16);
      bolt(seed + 100 + i * 17, s, [s[0] + Math.cos(a2) * len, s[1] + Math.sin(a2) * len], w * 0.5, jag * 0.45, 0);
    }
    above.line(pts, (t) => w * thin(t) + 4.5, rgb.ink);
    above.line(pts, (t) => w * thin(t), GOLD);
    above.line(pts, (t) => w * thin(t) * 0.36, rgb.paper);
  };
  const lineY = (x) => H / 2 - name.line.y - name.line.slope * (x + W / 2 - name.line.x);

  // ---- where the camera stands for each part: x, y, z, and how it's turned
  const SQUARE = [0, 0, D, 0, 0, 0];
  const LOW = [-W * 0.02, -H * 0.27, D * 0.94, -0.07, 0.03, -0.045];
  const SIDE = [W * 0.035, H * 0.27, D * 0.84, 0.1, -0.02, 0.03];
  const SIDE_IN = [W * 0.02, H * 0.265, D * 0.74, 0.03, -0.01, 0.01];
  const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const look = ([x, y, z, yaw, pitch, roll]) => {
    camera.position.set(x, y, z);
    camera.rotation.set(pitch, yaw, roll, 'YXZ');
  };
  const ray = new Vector3();
  /** The spot at depth `z` that's under (sx, sy) on screen, from the camera at `p`; and how big a pixel is there. */
  const spot = (p, sx, sy, z) => {
    ray.set(sx, sy, -D).applyEuler(new Euler(p[4], p[3], p[5], 'YXZ'));
    const k = (z - p[2]) / ray.z;
    return [p[0] + ray.x * k, p[1] + ray.y * k, z, k];
  };
  const place = (x, y, z, w, turn = 0, roll = 0) => {
    him.visible = true;
    him.position.set(x, y, z);
    him.rotation.set(0, turn, roll);
    him.scale.set(w, (w * 9) / 16, 1);
    him.u.size.value.set(w, (w * 9) / 16);
  };
  const echo = (dens, x, y, grow = 0) =>
    echoes.forEach((e, i) => {
      e.visible = him.visible && dens > 0.01;
      if (!e.visible) return;
      const k = i ? 0.5 : 1;
      e.position.set(him.position.x + x * k, him.position.y + y * k, him.position.z - 4 + 2 * i);
      e.rotation.copy(him.rotation);
      e.scale.copy(him.scale).multiplyScalar(1 + grow * k);
      e.scale.z = 1;
      for (const key of ['size', 'run']) e.u[key].value.copy(him.u[key].value);
      for (const key of ['relief', 'there']) e.u[key].value = him.u[key].value;
      e.u.dens.value = dens;
    });
  /** Print the name over him. */
  const printOver = (k) => {
    front.turn.value = k;
    shared.his.value.copy(him.position);
    shared.big.value.copy(him.scale);
  };

  /** Everything, set for frame `f` (between frames too: the camera moves at the screen's own rate). */
  function pose(f) {
    const n = Math.floor(f + 1e-4);
    const u = him.u;
    him.visible = false;
    him.renderOrder = 5;
    u.relief.value = 0;
    u.tone.value = 0.5;
    u.there.value = 1;
    u.drain.value = 0;
    u.run.value.set(0, 0, 0, 0);
    type.visible = f < AT.split;
    type.position.set(home.x, home.y, 0);
    type.rotation.set(0, 0, 0);
    front.turn.value = 0;
    front.c.value.setRGB(...rgb.ink);
    shared.cut.value = shared.wind.value = shared.sway.value = shared.press.value.y = 0;
    shared.clock.value = f / FPS;
    dark.visible = false;
    air.breath.value.w = air.dust.value.w = air.shade.value.w = 0;
    let shake = 0;
    let plates = 0;
    let ghost = [0, 0, 0, 0];

    if (f < AT.breath) {
      // two hands come up from under the page and take hold. The thumb goes: click
      const q = f - AT.click;
      const cam = between(SQUARE, LOW, both((f + 1) / 6));
      const gone = clamp((f - 9.6) / 2.4) ** 2;
      const w = W * 1.32;
      const [x, y, z, k] = spot(LOW, W * 0.07, -H * (0.21 + 0.62 * (1 - over(f / 3.4, 0.9)) + 0.75 * gone), D * 0.1);
      place(x, y, z, w * k, -0.1, -0.05);
      u.relief.value = H * 0.08;
      stand(name.cap * 0.42 * out(f / 5));
      ghost = [0.5, 10, -9, 0];
      plates = q < 0 ? 3 : 24 * Math.exp(-q * 0.55) + 2;
      shake = q < 0 ? 0 : 10 * Math.exp(-q * 0.6);
      if (q >= 0) {
        shared.sway.value = 3.4 * Math.exp(-q * 0.5);
        const c = [W * 0.125, -H * 0.12];
        if (q < 4) rush(n, ...c, H * mix(0.3, 0.62, q / 4), 1 - q / 5);
        if (q < 5) for (let i = 0; i < 4; i++) {
          const a = [2.5, 1.9, 1.15, 0.5][i] + (chance(n + i) - 0.5) * 0.5;
          const r = H * (0.2 + 0.2 * chance(n * 3 + i)) * (1 - q / 9);
          bolt(n * 13 + i * 5, c, [c[0] + Math.cos(a) * r * 1.7, c[1] + Math.sin(a) * r * 1.1], 15, 34, 1);
        }
      }
      look(cam);
    } else if (f < AT.face) {
      // he's here, from the right, side on. One breath, and the letters feel it
      const q = f - AT.breath;
      const cam = between(SIDE, SIDE_IN, both(q / 23));
      const slide = 1 - over(q / 5, 0.8);
      const gone = clamp((q - 20.6) / 2.4);
      const w = cover * 16 * 1.17;
      const [x, y, z, k] = spot(cam, W * (0.36 + 0.9 * slide), H * 0.075, -D * 0.14);
      place(x, y, z, w * k);
      printOver(1);
      u.relief.value = H * 0.1;
      u.there.value = 1 - gone;
      stand(name.cap * 0.42);
      ghost = [0.55, 16 + 260 * slide, -7, 0];
      plates = 14 * Math.exp(-q * 0.5) + 1.2;
      // he opens his mouth ten frames in
      const b = (q - 10.5) / FPS;
      if (b > 0) {
        const m = [W * 0.17, -H * 0.1];
        air.breath.value.set(m[0], m[1], H, clamp(b * 9) * (1 - clamp((b - 0.34) / 0.2)));
        air.age.value.x = b + 0.05;
        shared.wind.value = 30 * out(b / 0.16) * (1 - both((b - 0.3) / 0.25));
      }
      const whip = 1 - out(q / 4, 3);
      look(between(cam, LOW, whip));
    } else if (f < AT.cut) {
      // face to face; then he's far back, and it turns out he's sitting on the name
      const [fx, fb] = FEET[clamp(n - AT.face, 0, FEET.length - 1)];
      const q = f - AT.face;
      const run = clamp((f - AT.dash) / (AT.cut - AT.dash));
      const p = both((q - 9) / 15) * (1 - both(run * 1.5));
      const w = cover * 16 * 1.04 * mix(1, 1.5, run ** 3) * mix(1.1, 1, out(q / 7));
      const h = (w * 9) / 16;
      place(mix(0, perch.x - (fx - 0.5) * w, p), mix(-H * 0.005, perch.y - name.cap * 0.07 - (0.5 - fb) * h, p), 0, w);
      // he weighs something
      const sat = f - 58;
      const dip = sat > 0 ? name.cap * (0.05 + 0.11 * Math.exp(-sat * 0.45) * Math.cos(sat * 1.1)) * (run > 0 ? Math.max(-1.5, 1 - run * 9) : 1) : 0;
      shared.press.value.y = dip;
      him.position.y -= dip;
      type.position.y = home.y - H * 0.27 * (1 - both((q - 4) / 17));
      stand(name.cap * mix(0.5, 0.12, both(q / 20)));
      him.renderOrder = p > 0.6 || run > 0 ? 35 : 5;
      printOver(him.renderOrder === 5 ? 1 : 0);
      plates = 14 * Math.exp(-q * 0.5) + 1 + 18 * run;
      u.there.value = clamp(0.45 + q / 2);
      u.tone.value = mix(0.5, 0.25, p);
      ghost = [0.55, mix(15, 5, p), mix(-8, -2, p), 0];
      const [ax, ay] = [him.position.x + (fx - 0.5) * w, him.position.y + (0.5 - fb) * h + h * 0.1];
      const lean = both((f - 57) / 13) * (1 - both(run * 2));
      const cam = [perch.x * 0.8 * lean, (perch.y + H * 0.06) * lean * 0.7, D * (1 - 0.16 * lean), 0, 0, 0];
      if (f > 61 && run === 0) {
        // the air goes tight
        const k = (f - 61) / (AT.dash - 61);
        const [cx, cy] = [((ax - cam[0]) * D) / cam[2], ((ay - cam[1]) * D) / cam[2]];
        rush(Math.floor(n / 2), cx, cy, H * mix(1.05, 0.42, out(k)), 0.35 + 0.4 * k);
        for (let i = 0; i < 1 + Math.floor(k * 3.4); i++) {
          const a = chance(n * 5 + i) * Math.PI * 2;
          const r = H * (0.07 + 0.09 * k);
          bolt(n * 7 + i * 3, [cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.7], [cx + Math.cos(a + 0.7) * r * 1.9, cy + Math.sin(a + 0.7) * r * 1.7], 7 + 5 * k, 20, 1);
        }
        shake = 2.4 * k;
      }
      if (run > 0) {
        ghost = [0.75, 26 * run, -16 * run, -0.12 * run];
        shake = 5 + 16 * run;
        shared.sway.value = 5 * run;
        rush(n, 0, 0, H * mix(0.4, 0.62, run), 1);
        for (let i = 0; i < 3; i++) {
          const a = chance(n * 9 + i) * Math.PI * 2;
          bolt(n * 11 + i, [Math.cos(a) * H * 0.3, Math.sin(a) * H * 0.3], [Math.cos(a) * W * 0.6, Math.sin(a) * W * 0.6], 10 + 8 * run, 50, 1);
        }
      }
      look(cam);
    } else {
      // gone. A line from right to left, straight through the name
      const q = f - AT.cut;
      const tip = mix(W * 0.62, -W * 0.62, clamp((q - 0.4) / 2.6));
      stand(0);
      look(SQUARE);
      shared.cut.value = clamp(q);
      shared.tip.value = tip - home.x;
      const night = q < 4.4;
      dark.visible = night;
      if (night) front.c.value.setRGB(...rgb.paper);
      const w = q < 3 ? mix(16, 40, q / 3) : 3 + 37 * Math.exp(-(q - 3) * 0.75);
      const whole = clamp((AT.settle + 6 - f) / 6); // then it draws back into the letters
      if (whole > 0) {
        const pts = [];
        const [a, b] = [mix(home.x, W * 0.56, both(whole)), Math.max(tip, mix(home.x, -W * 0.56, both(whole)))];
        for (let i = 0; i <= 24; i++) pts.push([mix(a, b, i / 24), lineY(mix(a, b, i / 24))]);
        const taper = (t) => w * (q < 7 ? Math.sin(Math.PI * mix(0.12, 1, t)) ** 0.6 : 1);
        if (night) above.line(pts, (t) => taper(t) * 1.7 + 3, rgb.red);
        above.line(pts, taper, night ? rgb.paper : rgb.red);
      }
      if (q < 7.5) {
        shake = 14 * Math.exp(-Math.abs(q - 1.5) * 0.4);
        shared.sway.value = 4 * Math.exp(-q * 0.3);
        const back = clamp((q - 3) / 4.5);
        for (let i = 0; i < 4; i++) {
          const y = (chance(n * 3 + i) - 0.5) * H * 0.1;
          const [a, b] = [mix(W * 0.6, -W * 0.3, back), Math.min(tip, mix(W * 0.4, -W * 0.6, back))];
          bolt(n * 17 + i * 7, [a, lineY(a) + y], [b, lineY(b) + y * 0.4], (i ? 9 : 20) * (1 - back * 0.7), H * (i ? 0.1 : 0.05), 3);
        }
      }
      if (f >= AT.land) {
        // and he's down, on the far side of it
        const g = f - AT.land;
        const drawn = f >= AT.drawn && f < AT.settle;
        const small = both((f - AT.settle + 1) / 15);
        const w1 = Math.min(cover * 16 * 1.02, (H * 1.2 * 16) / 9);
        const w2 = (H * 0.56 * 16) / 9;
        const wq = mix(w1, w2, small);
        const hq = (wq * 9) / 16;
        const skid = 1 - out(g / 6, 4);
        place(mix(mix(-W * 0.07, -W * 0.5 + w2 * 0.45, small), W * 0.4, skid), hq / 2 - H / 2 - H * 0.012, D * 0.34 * skid, wq);
        printOver(drawn ? 0 : 1 - both((f - 98) / 6));
        u.tone.value = drawn ? 0 : 0.5;
        plates = drawn ? 0 : 26 * Math.exp(-g * 0.45) + 1;
        shake = Math.max(shake, 12 * Math.exp(-g * 0.5));
        ghost = drawn ? [0.8, 14, -10, 0] : [0.55, 12 + 240 * skid, -8, 0];
        const [cx, cy] = [him.position.x - wq * 0.13, -H / 2 + hq * 0.13];
        air.shade.value.set(cx + wq * 0.03, cy - hq * 0.02, wq * 0.33, 0.5);
        const age = g / FPS;
        air.dust.value.set(cx, cy, W * 0.5, clamp(1.1 - age * 1.7));
        air.age.value.y = age + 0.12;
        if (drawn) rush(Math.floor(n / 2), W * 0.02, H * 0.0, H * 0.66, 0.8);
        // the name's gone home; he goes back to being ink, and then paper
        const after = (f - AT.split) / FPS;
        u.drain.value = both(after / 0.26);
        u.there.value = 1 - both((after - 0.16) / 0.62);
        air.shade.value.w *= u.there.value;
        ghost[0] *= clamp(1 - after / 0.25);
      }
    }
    if (shake > 0.3) {
      camera.position.x += Math.sin(n * 12.9) * shake;
      camera.position.y += Math.cos(n * 7.7) * shake;
      camera.rotation.z += Math.sin(n * 5.1) * shake * 0.0007;
    }
    u.plates.value.set(plates, plates * 0.35);
    sky.visible = air.breath.value.w > 0 || air.dust.value.w > 0 || air.shade.value.w > 0;
    him.visible &&= u.there.value > 0;
    echo(...ghost);
    under.done();
    above.done();
  }

  return {
    /** Every part once, unseen, so nothing's built while it's running. */
    warm() {
      for (const f of [AT.click, AT.breath + 13, AT.face + 1, AT.dash - 2, AT.dash + 4, AT.cut + 2, AT.land + 2, AT.settle, 0]) this.render(f);
    },
    /** Draws it, and says whether it's gone dark. */
    render(f) {
      pose(f);
      renderer.render(scene, camera);
      return dark.visible;
    },
    drop() {
      scene.traverse((m) => {
        m.geometry?.dispose();
        m.material?.dispose();
      });
      clip.dispose();
      outline.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
