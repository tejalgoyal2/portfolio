import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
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
  Texture,
  Vector4,
  VideoTexture,
  WebGLRenderer,
} from 'three';
import { token } from './colours';

/**
 * The opening, staged on the page itself, in one shot with no cuts. The name
 * stands on the page. He comes in from the right and skids to a stop beside it,
 * on the same line the letters stand on. A strip of the page opens for a look at
 * his face, one breath, and shuts to a hairline through the name. He draws back,
 * and then he goes: right to left, from one edge of the page to the other. He
 * skids to a stop past the T with his back to it. Only then does he turn, and
 * come down in front, and put the sword away.
 *
 * There's no picture and no frame anywhere: he's been cut out of every frame.
 * clip.mp4 has his colours on the top half and his outline, as a mask, on the
 * bottom. stance.webp and turn.webp are single frames of it, whole. What the
 * footage hasn't got is how he gets from one to the next, so those frames are
 * made here out of the ones it has: `smear` holds a slice of him and drags it out
 * along the way he came, the way an animator would paint it, and he turns round
 * as what he is, a figure cut out of paper, one side and then the other. The rest (the dots he's printed
 * in, the copies he leaves behind, the strip, the lightning, the cut) is the
 * page's own ink.
 *
 * One unit is one CSS pixel at z = 0, where the name is, so with the camera
 * square on it's exactly where the page has it.
 */
export const FPS = 24000 / 1001;
// the frame each part starts on
export const AT = { enter: 1, still: 10.5, look: 17, shut: 32, coil: 36, go: 43, there: 60, turn: 67, front: 73, come: 76, land: 81, drawn: 86, settle: 89, click: 99, split: 103, last: 129 };
const FOV = 34;
const SLICES = 18; // the blocks of type are this many outlines deep
const GOLD = [1, 0.776, 0.11];
const SLOPE = '0.035'; // the cut climbs this much, going right (letterpress.js has the same line)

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

// him: either the clip (colours above, mask below) or the one still
const CLIP = `uniform sampler2D clip;uniform float still;
float mask(vec2 p){vec2 q=step(vec2(0),p)*step(p,vec2(1));return q.x*q.y*(still>.5?texture2D(clip,p).a:smoothstep(.08,.92,texture2D(clip,vec2(p.x,clamp(p.y,.002,.998)*.5)).g));}
vec3 pic(vec2 p){return still>.5?texture2D(clip,p).rgb:texture2D(clip,vec2(p.x,.5+clamp(p.y,.002,.998)*.5)).rgb;}`;
// how much of a spot the ink covers, as a dot on a turned screen
const DOTS = `float dots(vec2 p,float cell,float k){vec2 g=mat2(.966,-.259,.259,.966)*p/cell;float r=length(fract(g)-.5),aa=fwidth(g.x)*1.1,w=sqrt(clamp(k,0.,1.))*.76;return smoothstep(w+aa,w-aa,r)*step(.004,k);}`;
const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`;

// the strip that opens: how far a spot is inside it, in pixels
const SLIT = `uniform vec4 slit;uniform vec2 px;uniform float sweep;float within(){vec2 p=(gl_FragCoord.xy/px-.5)*slit.zw;float y=p.y-slit.x-p.x*float(${SLOPE});return min(slit.y-abs(y),(p.x-y*.5-sweep)*.9);}`;

const FLAT_VS = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const HIM_FS = `${CLIP}${DOTS}${NOISE}${SLIT}uniform vec2 size,plates;uniform vec4 run;uniform vec3 smear,ink,paper,one;uniform float tone,cell,there,drain,flat_,dens,wave,clock,only;varying vec2 u;
void main(){
if(only>.5&&within()<0.)discard;
vec2 v=u;float a=1.;
if(smear.x>.002){// hold a slice of him and drag it out behind, each row as far as it likes
float x=v.x*(1.+smear.x),n=ns(vec2(smear.z*3.1,v.y*22.)),f=h2(vec2(floor(v.y*170.),floor(smear.z)));
float at=smear.y+.24*(n-.5)+.03*(f-.5),l=smear.x*(.4+.6*n);
if(x<at)v.x=x;
else if(x<at+l){float k=(x-at)/l;v.x=at+.05*k;a=smoothstep(.0,.12,.28+.85*f-k)*smoothstep(1.,.97,k*step(.5,f)+.0);}
else{v.x=x-l;a=1.-smoothstep(.3,.8,smear.x);}}
v.y+=wave*sin(v.x*11.+clock*13.)*smoothstep(.35,.9,v.x)*smoothstep(.3,.6,v.y);
a*=mask(v);if(a<.01)discard;
vec2 q=v*size;
vec4 e=vec4(q.x,size.x-q.x,size.y-q.y,q.y)/max(run,vec4(.001));
float k=smoothstep(0.,1.,min(min(e.x,e.y),min(e.z,e.w)))*clamp(there*1.7-.7*v.y,0.,1.);
if(flat_>.5){gl_FragColor=vec4(one,a*dots(q,cell*1.15,k*dens));return;}
if(k<.995)a*=dots(q,cell,k);
if(a<.01)discard;
vec2 o=plates/size;vec3 c=vec3(pic(v+o).r,pic(v).g,pic(v-o).b);
float l=dot(c,vec3(.35,.5,.15));
if(tone>0.){// the way a comic shades: dots of ink where it's dark, of paper where it's light
float n=dots(q,cell,clamp(.62-l*1.25,0.,.6)),w=dots(q+cell*.5,cell,clamp((l-.66)*.9,0.,.3));
c=mix(c,mix(mix(c*1.06,ink,n*.8),paper,w*.55),tone);}
c=mix(c,mix(ink,paper,smoothstep(.16,.42,l)),drain);
gl_FragColor=vec4(c,a);}`;

const TYPE_VS = `uniform float wind,clock,hit;uniform vec2 pass;varying vec2 u,at;
void main(){u=uv;vec3 p=position;at=p.xy;
p.x-=wind*(.55+.45*sin(p.x*.012+clock*9.))*(p.y*.012+.6);p.y+=wind*.22*sin(p.x*.016+clock*11.);
// the cut going through: each letter's lifted as it's passed, and rings after
float d=p.x-pass.x;float w=pass.y;
p.y+=hit*(exp(-d*d/(w*w))*.9+step(0.,d)*exp(-d/(w*3.2))*sin(d/w*2.6)*.5);p.x-=hit*exp(-d*d/(w*w))*.7;
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
// `cut`: a hair of red along the line, as far as it's got. Where the strip is open, the name's paper
const TYPE_FS = `${SLIT}uniform sampler2D t;uniform vec3 c,paper,red,line;uniform float cut,tip,face;varying vec2 u,at;
void main(){float a=texture2D(t,u).a;if(a<.02)discard;vec3 k=c;
if(face>.5)k=mix(k,paper,smoothstep(-.7,.7,within()));
float d=abs(at.y-(line.x+line.y*(at.x-line.z)));k=mix(k,red,cut*step(tip,at.x)*smoothstep(1.9,.8,d));
gl_FragColor=vec4(k,a);}`;

// the strip: a field of the page's red with the air rushing through it, and his breath
const STRIP_FS = `${DOTS}${NOISE}${SLIT}uniform vec3 ink,paper,red;uniform vec4 breath;uniform float cell,clock,age;uniform vec3 trim;uniform vec3 gold;varying vec2 p;
void main(){float w=within();
if(w<0.){// two thin strips alongside it, running the other way
float y=p.y-slit.x-p.x*float(${SLOPE}),d=abs(y)-slit.y-trim.z;
if(slit.y<2.||d<0.||d>trim.x||p.x-y*.5>trim.y)discard;
gl_FragColor=vec4(y>0.?mix(gold,ink,dots(p,cell,.16)):ink,1.);return;}
vec3 c=red;c=mix(c,ink,dots(p,cell*1.5,clamp(.34-w/slit.y*.34,0.,.34))*.9);
float r=floor(p.y/5.),s=h2(vec2(r,3.)),x=p.x+clock*(1500.+2600.*s);
float l=smoothstep(.72,.74,ns(vec2(x*.0021+s*40.,r)))*step(.62,s);c=mix(c,mix(ink,paper,step(.86,s)),l*.85);
vec2 d=p-breath.xy;float bx=-d.x-d.y*.1,n=ns(vec2(bx*.011-age*3.2,d.y*.02+age))*.65+ns(vec2(bx*.03-age*6.,d.y*.045))*.35;
float b=exp(-pow(d.y/(breath.z*.04+bx*.2),2.))*smoothstep(0.,breath.z*.05,bx)*smoothstep(age*breath.z*2.6,age*breath.z*1.4,bx)*smoothstep(.28,.7,n)*breath.w;
c=mix(c,paper,dots(p,cell,b*.85));
c=mix(c,ink,smoothstep(5.,3.6,w));gl_FragColor=vec4(c,1.);}`;

// the dust off his feet, and his shadow: dots, like everything
const AIR_VS = 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const AIR_FS = `${DOTS}${NOISE}uniform vec3 ink;uniform vec4 dust,shade;uniform float age,cell;varying vec2 p;
void main(){float k=0.;
if(dust.w>0.){vec2 d=(p-dust.xy)/dust.z;float x=d.x+.05,n=ns(vec2(x*7.-age*3.,d.y*9.))*.7+ns(d*22.)*.3;
k=exp(-pow((d.y-.02)/(.025+max(x,0.)*.2),2.))*smoothstep(-.03,.02,x)*smoothstep(age*2.6,age*1.2,x)*smoothstep(.25,.7,n)*dust.w;}
if(shade.w>0.){vec2 d=(p-shade.xy)/vec2(shade.z,shade.z*.1);k=max(k,(1.-smoothstep(.35,1.,length(d)))*shade.w);}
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

export function createFilm({ canvas, video, stance, turned, name }) {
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
  // what's drawn on the glass sits in front of the camera, in pixels from its middle
  const glass = new Group();
  glass.position.z = -D;
  camera.add(glass);
  const cell = Math.max(5, H / 135);
  const slit = { value: new Vector4(0, 0, W, H) }; // its middle, half its height; and the screen
  const sweep = { value: 0 }; // how far across the strip has come
  const px = { value: renderer.getDrawingBufferSize(new Vector2()) };
  const clock = { value: 0 };
  const inks = { ink: { value: colour(rgb.ink) }, paper: { value: colour(rgb.paper) }, red: { value: colour(rgb.red) } };

  const clip = new VideoTexture(video);
  const whole = new Texture(stance);
  const facing = new Texture(turned);
  whole.needsUpdate = facing.needsUpdate = true;
  for (const t of [clip, whole, facing]) {
    t.colorSpace = NoColorSpace;
    t.minFilter = t.magFilter = LinearFilter;
    t.generateMipmaps = false;
  }

  // ---- him: from the clip, from the still, and flat printings of the still
  const plane = new PlaneGeometry(1, 1);
  const figure = (order, { still = false, one = null, parent = scene, only = false } = {}) => {
    const u = {
      ...inks,
      slit,
      sweep,
      px,
      clock,
      clip: { value: still === true ? whole : still || clip },
      still: { value: still ? 1 : 0 },
      size: { value: new Vector2(1, 1) },
      plates: { value: new Vector2() },
      run: { value: new Vector4() },
      smear: { value: new Vector3(0, 0.4, 0) },
      tone: { value: 0.5 },
      cell: { value: cell },
      there: { value: 1 },
      drain: { value: 0 },
      wave: { value: 0 },
      only: { value: only ? 1 : 0 },
      flat_: { value: one ? 1 : 0 },
      dens: { value: 0 },
      one: { value: colour(one || rgb.ink) },
    };
    const m = new Mesh(plane, new ShaderMaterial({ uniforms: u, vertexShader: FLAT_VS, fragmentShader: HIM_FS, side: DoubleSide, transparent: true, depthTest: false }));
    m.u = u;
    m.renderOrder = order;
    m.frustumCulled = false;
    m.visible = false;
    parent.add(m);
    return m;
  };
  /** Stand him somewhere: his left edge, the height of the ground, how wide; `foot` is how far down the picture his feet are. */
  const put = (m, { left, ground, w, z = 0, foot = 1, smear = 0, hold = 0.4, dice = 0, tall = 9 / 16 }) => {
    const h = w * tall;
    m.visible = true;
    m.position.set(left + (w * (1 + smear)) / 2, ground + (foot - 0.5) * h, z);
    m.scale.set(w * (1 + smear), h, 1);
    m.u.size.value.set(w, h);
    m.u.smear.value.set(smear, hold, dice);
  };
  const stand = { still: figure(32, { still: true }), live: figure(33), front: figure(33, { still: facing, parent: glass }) };
  const echoes = [figure(3, { still: true, one: rgb.red }), figure(4, { still: true, one: GOLD })];
  const trail = [0, 1, 2, 3, 4].map((i) => figure(6, { still: true, one: i % 2 ? rgb.red : GOLD }));
  const close = figure(8, { parent: glass, only: true });
  // the clip cuts off his back foot. On a very wide screen that would show, so he runs out into dots there
  for (const m of [stand.still, ...echoes, ...trail]) m.u.run.value.y = Math.min(W * 0.53, H * 0.88) * 0.16;

  // ---- the name as blocks of type: its outline, stacked, red all the way down
  const outline = new CanvasTexture(name.canvas);
  outline.colorSpace = NoColorSpace;
  outline.anisotropy = 8;
  const type = new Group();
  const home = { x: name.x + name.w / 2 - W / 2, y: H / 2 - (name.y + name.h / 2) };
  const shared = {
    ...inks,
    slit,
    sweep,
    px,
    clock,
    t: { value: outline },
    line: { value: new Vector3(H / 2 - name.line.y - home.y, -name.line.slope, name.line.x - W / 2 - home.x) },
    cut: { value: 0 },
    tip: { value: 0 },
    wind: { value: 0 },
    hit: { value: 0 },
    pass: { value: new Vector2(0, name.cap * 0.8) },
  };
  const block = new PlaneGeometry(name.w, name.h, 160, 4);
  for (let i = 0; i <= SLICES; i++) {
    const top = i === SLICES;
    const c = top ? colour(rgb.ink) : colour(rgb.red).multiplyScalar(0.55 + (0.45 * i) / SLICES);
    const m = new Mesh(block, new ShaderMaterial({ transparent: true, depthTest: false, vertexShader: TYPE_VS, fragmentShader: TYPE_FS, uniforms: { ...shared, c: { value: c }, face: { value: top ? 1 : 0 } } }));
    m.renderOrder = 10 + i;
    type.add(m);
  }
  type.position.set(home.x, home.y, 0);
  scene.add(type);
  const front = type.children[SLICES].material.uniforms;
  const raise = (depth) =>
    type.children.forEach((m, i) => {
      m.position.z = -depth * (1 - i / SLICES);
      m.visible = i === SLICES || depth > 0.5;
    });

  const sheet = (order, fragmentShader, uniforms) => {
    const m = new Mesh(new PlaneGeometry(W * 1.1, H * 1.1), new ShaderMaterial({ transparent: true, depthTest: false, vertexShader: AIR_VS, fragmentShader, uniforms }));
    m.renderOrder = order;
    glass.add(m);
    return m;
  };
  const dark = sheet(0, 'uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}', inks);
  const air = { ink: inks.ink, dust: { value: new Vector4() }, shade: { value: new Vector4() }, age: { value: 0 }, cell: { value: cell } };
  const sky = sheet(2, AIR_FS, air);
  const band = { ...inks, slit, sweep, px, clock, gold: { value: colour(GOLD) }, trim: { value: new Vector3() }, breath: { value: new Vector4() }, age: { value: 0 }, cell: { value: cell } };
  const strip = sheet(7, STRIP_FS, band);
  const under = new Ink(6000, 1);
  const above = new Ink(12000, 40);
  glass.add(under.mesh);
  scene.add(above.mesh); // the cut's in the page, not on the glass

  /** Lines rushing in on a point, the way manga has you look somewhere. */
  const rush = (n, x, y, open, amount, c = rgb.ink) => {
    const far = Math.hypot(W, H) * 0.75;
    const many = Math.round(90 * amount);
    for (let i = 0; i < many; i++) {
      const r = (k) => chance(n * 31 + i * 7.3 + k);
      const a = ((i + r(1)) / many) * Math.PI * 2;
      const from = open * (1 + r(2) * 0.7);
      const w = mix(3, 17, r(3) ** 2) * amount;
      const [cx, cy] = [Math.cos(a), Math.sin(a)];
      under.line([[x + cx * from * 1.25, y + cy * from], [x + cx * far, y + cy * far]], (t) => t * w, c);
    }
  };
  /** Wind across the page, right to left. */
  const gust = (n, amount, c = rgb.ink) => {
    for (let i = 0; i < 26 * amount; i++) {
      const r = (k) => chance(i * 9.7 + k);
      const l = W * mix(0.12, 0.5, r(1));
      const x = W * 0.8 - ((r(2) * 2 + n * mix(0.11, 0.24, r(3))) % 1.9) * W;
      const y = (r(4) - 0.5) * H;
      under.line([[x, y], [x + l * 0.3, y + 1], [x + l, y + 3]], (t) => Math.sin(Math.PI * t ** 0.6) * mix(1, 4.5, r(5)) * amount, c);
    }
  };
  /** Lightning, as it's inked: a black edge, gold, and paper down the middle. */
  const bolt = (seed, a, b, w, jag, forks = 2) => {
    const pts = [a];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy) || 1;
    const steps = Math.max(5, Math.round(l / (w * 5 + 14)));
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
  /** The cut itself, from `a` to `b` (right to left): a long blade of light. */
  const blade = (a, b, w, night) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) pts.push([mix(a, b, i / 40), lineY(mix(a, b, i / 40))]);
    // the point of it's where he is; it's widest a little behind that
    const lens = (t) => Math.min(1, (1 - t) * 9) ** 0.8 * mix(0.35, 1, t ** 2.2);
    if (night) {
      above.line(pts, (t) => w * lens(t) * 2.1 + 3, rgb.red);
      above.line(pts, (t) => w * lens(t) * 1.35 + 1.5, GOLD);
    }
    above.line(pts, (t) => w * lens(t) + 1, night ? rgb.paper : rgb.red);
  };

  // ---- where everything stands
  const ground = H / 2 - name.base; // the line the letters stand on is the one he stands on
  const right = name.x + name.w - W / 2;
  const S = { w: Math.min(W * 0.53, H * 0.88), foot: 0.968, z: D * 0.08 };
  S.left = right + W * 0.004 - S.w * 0.06;
  const L = { w: (H * 0.52 * 16) / 9 };
  L.left = -W / 2 - L.w * 0.05;
  L.ground = -H / 2 - H * 0.03;
  const SQUARE = [0, 0, D, 0, 0, 0];
  // the page moves over so there's room for him, then goes with him
  const RIGHT = [W * 0.178, H * 0.05, D * 1.05, 0.05, 0, 0];
  // the far side of it: where he stops, past the T, and the page moved over to show both
  const F = { w: S.w * 0.74 };
  F.left = name.x - W / 2 - F.w * 0.8;
  const LEFT = [(F.left + right) / 2, H * 0.03, D * Math.max(1, ((right - F.left) * 1.13) / W), -0.04, 0, 0];
  // facing us: as tall as he was, then as big as he'll be when he lands
  const TALL = 840 / 620;
  const N0 = (F.w * (9 / 16) * 0.92) / TALL;
  const big = L.w * 1.32;
  const N1 = { w: big * 0.45 };
  N1.left = L.left - big * 0.03 + big * 0.1875 - N1.w * 0.27;
  N1.ground = L.ground + big * (9 / 16) * 0.76 + N1.w * TALL * (0.19 - 0.98);
  const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const v = new Vector3();
  // the cut, start to finish: off the mark, through the name, and the skid
  const run = (t) => (t <= 0 ? 0 : t < 0.62 ? 0.78 * (t / 0.62) ** 1.35 : 0.78 + 0.22 * out((t - 0.62) / 0.38, 2.2));
  const onGlass = (x, y, z = 0) => {
    v.set(x, y, z).project(camera);
    return [(v.x * W) / 2, (v.y * H) / 2];
  };
  /** And from the glass to the page behind it, for what's drawn in the page's own ink. */
  const onPage = (x, y) => {
    v.set((x * 2) / W, (y * 2) / H, 0.5).unproject(camera).sub(camera.position);
    const k = -camera.position.z / v.z;
    return [camera.position.x + v.x * k, camera.position.y + v.y * k];
  };
  const starAt = (x, y, r, c1, c2) => {
    for (const [k, c] of [[1.12, rgb.ink], [1, c1], [0.62, c2]]) {
      const w = r * 0.13 * k + (c === rgb.ink ? 4 : 0);
      above.line([[x - r * 1.7 * k, y], [x, y], [x + r * 1.7 * k, y]], (t) => w * (1 - Math.abs(t - 0.5) * 2), c);
      above.line([[x, y - r * k], [x, y], [x, y + r * k]], (t) => w * (1 - Math.abs(t - 0.5) * 2), c);
    }
  };

  /** Everything, set for frame `f` (between frames too: it all moves at the screen's own rate). */
  function pose(f) {
    const n = Math.floor(f + 1e-4);
    clock.value = f / FPS;
    for (const m of [stand.still, stand.live, stand.front, close, ...echoes, ...trail]) m.visible = false;
    stand.still.rotation.y = 0;
    for (const m of [stand.still, stand.live, stand.front]) {
      m.u.there.value = 1;
      m.u.drain.value = 0;
      m.u.tone.value = 0.5;
      m.u.wave.value = 0;
    }
    type.visible = f < AT.split;
    front.c.value.setRGB(...rgb.ink);
    shared.cut.value = shared.wind.value = shared.hit.value = 0;
    slit.value.y = -9; // shut
    air.dust.value.w = air.shade.value.w = band.breath.value.w = 0;
    let shake = 0;
    let plates = 1;
    let ghost = 0; // how strongly the flat printings show behind him

    // ---- the camera: over to him, along with him, and square again before the name parts
    const over1 = both((f + 1) / 9);
    const along = both((f - AT.go - 2) / 14);
    const back = both((f - AT.front + 2) / 13);
    const cam = between(between(between(SQUARE, RIGHT, over1), LEFT, along), SQUARE, back);
    cam[2] -= D * 0.035 * both((f - AT.still) / 20) * (1 - along); // leaning in while he waits
    camera.position.set(cam[0], cam[1], cam[2]);
    camera.rotation.set(cam[4], cam[3], cam[5], 'YXZ');
    camera.updateMatrixWorld();
    raise(name.cap * 0.4 * both(f / 9) * (1 - both((f - AT.front) / 16)));

    if (f < AT.go) {
      // ---- in from the right, too fast to see, and he skids to a stop
      const q = (f - AT.enter) / (AT.still - AT.enter);
      const x = (t) => W * 0.8 * (1 - over(t, 0.55)) - S.w * 0.02 * Math.sin(Math.PI * clamp(t));
      if (q > 0) {
        const lag = Math.max(0, x(clamp(q) - 0.3) - x(q));
        const smear = q < 1 ? clamp((lag / S.w) * 1.3, 0, 2.2) * (1 - clamp(q) ** 3) : 0;
        const wind = clamp(1 - (f - AT.still) / 9);
        // waiting: he sinks into it, a breath at a time; then he gathers himself
        const breath = Math.sin(((f - AT.still) / 20) * Math.PI) * (f > AT.still ? 1 : 0);
        const coil = both((f - AT.coil) / 6);
        put(stand.still, { left: S.left + x(q) + W * 0.075 * coil, ground: ground - H * 0.004 * breath, w: S.w * (1 + 0.015 * breath + 0.01 * coil), z: S.z + D * 0.24 * (1 - out(q)), foot: S.foot, smear, hold: 0.42, dice: n * 1.7 });
        stand.still.renderOrder = 5;
        stand.still.scale.y *= 1 - 0.05 * coil;
        stand.still.position.y -= stand.still.scale.y * 0.024 * coil;
        stand.still.u.wave.value = 0.004 + 0.03 * wind * (q > 0.5 ? 1 : 0);
        plates = 1 + 10 * (1 - clamp(q)) + 3 * coil;
        ghost = 0.55;
        const [fx, fy] = onGlass(S.left + x(q) + S.w * 0.37, ground, S.z);
        air.shade.value.set(fx + S.w * 0.2, fy - 2, S.w * 0.62, 0.5 * clamp(q * 2 - 1));
        const age = (f - 5) / FPS;
        air.dust.value.set(fx, fy, W * 0.42, f > 5 ? clamp(1.25 - age * 1.9) : 0);
        air.age.value = Math.max(0, age) + 0.05;
      }
      gust(f, clamp(1 - Math.abs(f - 5) / 9));
      shared.wind.value = 22 * clamp(f / 5) * clamp((15 - f) / 8);
      shake = q > 0.55 ? 9 * Math.exp(-(f - 7) * 0.45) : 0;

      // ---- the strip: his face, one breath over the name, and shut
      const since = f - AT.look;
      const open = f < AT.shut ? over(since / 5, 0.9) : 1 - both((f - AT.shut) / 3.6);
      const hair = f >= AT.shut + 3 ? clamp((AT.go + 1 - f) / 3) : 0;
      if (f > AT.look && open > 0.003) {
        const [ax, ay] = onGlass(-W / 2, lineY(-W / 2));
        const [bx, by] = onGlass(W / 2, lineY(W / 2));
        slit.value.x = mix(ay, by, -ax / (bx - ax)) + H * 0.035 * open;
        slit.value.y = H * 0.235 * open + 1.2;
        sweep.value = mix(W * 0.62, -W * 0.75, out(since / 5, 2.2));
        band.trim.value.set(H * 0.02 * open, mix(-W * 0.75, W * 0.75, out((since - 1.5) / 6, 2.4)), H * 0.018 * open);
        strip.visible = true;
        const t = since / (AT.shut + 3 - AT.look);
        const w = Math.max(W * 0.86, H * 1.35) * mix(1, 1.1, t);
        const h = (w * 9) / 16;
        const [ex, ey] = [W * 0.215 - W * 0.04 * t + W * 0.5 * (1 - out(since / 7, 3)), slit.value.x];
        close.visible = true;
        close.position.set(ex + 0.17 * w, ey + 0.09 * h, 0);
        close.scale.set(w, h, 1);
        close.u.size.value.set(w, h);
        close.u.plates.value.set(2 + 12 * (1 - clamp(open)), 1);
        const b = (since - 7) / FPS;
        band.breath.value.set(ex - 0.03 * w, ey - 0.13 * h, H, b > 0 ? clamp(b * 9) * (1 - clamp((b - 0.36) / 0.14)) : 0);
        band.age.value = Math.max(0, b) + 0.03;
        if (b > 0) shared.wind.value = 26 * out(b / 0.14) * (1 - both((b - 0.3) / 0.16));
      } else strip.visible = false;
      if (hair > 0) above.line([[-W, lineY(-W)], [W, lineY(W)]], () => 1.6 * hair + 0.4, rgb.red);

      // ---- not a sound
      if (f > AT.coil) {
        const k = (f - AT.coil) / (AT.go - AT.coil);
        const [cx, cy] = onGlass(S.left + S.w * 0.3 + W * 0.075 * both(k * 1.1), ground + S.w * 0.24);
        rush(n, cx, cy, H * mix(0.95, 0.5, out(k)), 0.5 + 0.4 * k);
        for (let i = 0; i < 2; i++) {
          const a = chance(n * 5 + i) * Math.PI * 2;
          const [hx, hy] = [S.left + S.w * 0.31 + W * 0.075 * both(k * 1.1), ground + S.w * 0.3];
          const r = S.w * 0.17;
          bolt(n * 7 + i * 3, [hx + Math.cos(a) * r * 0.4, hy + Math.sin(a) * r * 0.4], [hx + Math.cos(a + 0.7) * r * 1.9, hy + Math.sin(a + 0.7) * r * 1.5], 8, 20, 1);
        }
        shake = 3 * k;
      }
      dark.visible = false;
    } else {
      // ---- and he goes. Right to left, from one edge of the page to the other
      strip.visible = false;
      const q = (f - AT.go) / (AT.there - AT.go);
      const [from, to] = [S.left + S.w * 0.06 + W * 0.075, F.left + F.w * 0.06];
      const head = mix(from, to, run(q));
      const tail = mix(from, to, run(q - 0.32));
      const night = q < 0.82;
      dark.visible = night;
      if (night) front.c.value.setRGB(...rgb.paper);
      // the point of it's just ahead of him, until he stops and it doesn't
      const point = night ? head - W * 0.03 : mix(head - W * 0.03, -W * 1.4, out((q - 0.82) / 0.22, 2));
      shared.cut.value = 1;
      shared.tip.value = point - home.x;
      shared.pass.value.x = point - home.x;
      shared.hit.value = name.cap * 0.16 * (night ? 1 : Math.exp(-(q - 0.82) * 7));
      const gone = clamp((AT.settle + 8 - f) / 7); // the line draws back into the letters
      if (gone > 0) {
        const w = H * 0.034 * (night ? 0.55 + 0.6 * q : Math.exp(-Math.max(0, q - 0.95) * 5));
        if (q < 1.45) blade(W * 1.4, point, w, night);
        else {
          const [a, b] = [mix(home.x, W * 1.2, both(gone)), mix(home.x, -W * 1.4, both(gone))];
          above.line([[a, lineY(a)], [b, lineY(b)]], () => 3 * gone, rgb.red);
        }
      }
      // over the letters while he's going through them, and behind them once he's past
      stand.still.renderOrder = night ? 32 : 5;
      const foot = F.left + F.w * 0.37;
      if (f < AT.front) {
        const w = mix(S.w, F.w, both(q));
        // from where he stood, down until the line's in his hands, and onto his feet again
        const low = mix(ground, lineY(head) - w * 0.3, both(q * 3.2) * (1 - both((q - 0.56) / 0.26)));
        const wind = clamp(1.5 - q * 0.6);
        put(stand.still, { left: head - w * 0.06, ground: low, w, foot: S.foot, smear: clamp((tail - head) / w, 0, 2.4) * (1 - both((q - 0.72) / 0.34)), hold: 0.34, dice: n * 2.3, z: S.z * (1 - clamp(q * 3)) });
        stand.still.u.wave.value = q > 0.8 ? 0.004 + 0.034 * wind : 0;
        plates = night ? 12 : 1 + 11 * clamp((1.2 - q) * 2.4);
        ghost = night ? 0 : 0.55;
      }
      if (night)
        for (let i = 0; i < 3; i++) {
          const back2 = W * (0.12 + 0.2 * chance(n + i * 5));
          const y = (chance(n * 3 + i) - 0.5) * H * 0.16;
          bolt(n * 17 + i * 7, [head + W * 0.02, lineY(head) + y * 0.3], [head + back2, lineY(head + back2) + y], 13 - i * 2, H * 0.05, 2);
        }
      // what he leaves behind him: himself, over and over, going out one by one
      trail.forEach((m, i) => {
        const k = 0.06 + i * 0.155;
        const since = (q - k - 0.1) * (AT.there - AT.go);
        const dens = since < 0 ? 0 : (night ? 0.62 : 0.5) * (1 - clamp(since / (9 + i * 0.8)));
        if (dens < 0.02) return;
        const w = mix(S.w, F.w, both(k)) * 0.96;
        const x = mix(from, to, run(k));
        put(m, { left: x - w * 0.06, ground: lineY(x) - w * 0.3, w, foot: S.foot, z: -30, smear: 0.12, hold: 0.45, dice: i });
        m.u.dens.value = dens;
        m.u.there.value = 1;
      });
      if (f < AT.land) shake = night ? 7 : 11 * Math.exp(-(q - 0.82) * 7);

      if (!night && f < AT.land) {
        // ---- the skid, and he's still. It's done
        const [fx, fy] = onGlass(foot, ground);
        const age = (f - AT.there + 4) / FPS;
        air.dust.value.set(onGlass(head + F.w * 0.31, ground)[0], fy, W * 0.3, 0.8 * clamp(1.2 - age * 1.9));
        air.age.value = Math.max(0, age) + 0.05;
        const less = both((f - AT.turn) / 6); // (there's less of him, facing us)
        air.shade.value.set(fx + F.w * 0.12 * (1 - less), fy - 2, F.w * mix(0.5, 0.2, less), 0.5 * (1 - clamp((f - AT.come) / 2)));
      }
      if (f >= AT.turn && f < AT.land) {
        // ---- he turns: the side of him swings away, and round comes the front
        const a = both((f - AT.turn) / (AT.front - AT.turn)) * Math.PI;
        const [px_, py] = onGlass(foot, ground);
        const far = D / camera.position.z;
        if (a < Math.PI / 2) {
          stand.still.rotation.y = a;
          const x = stand.still.position.x - foot;
          stand.still.position.x = foot + x * Math.cos(a);
          stand.still.position.z -= x * Math.sin(a);
          plates = 1 + 9 * Math.sin(a);
        } else {
          stand.still.visible = false;
          // and comes, a step and he's down in front of us
          const u = clamp((f - AT.come) / (AT.land - AT.come)) ** 1.6;
          const dip = Math.sin(Math.PI * clamp((f - AT.front) / (AT.come - AT.front + 1))) * (u > 0 ? 0 : 1);
          const w = mix(N0 * far, N1.w, u);
          const left = mix(px_ - N0 * far * 0.42, N1.left, u);
          const m = stand.front;
          put(m, { left, ground: mix(py, N1.ground, u) + H * 0.09 * Math.sin(Math.PI * u), w, tall: TALL, foot: 0.98 });
          m.rotation.y = (a - Math.PI) * 0.92;
          m.scale.y *= 1 - 0.07 * dip;
          m.position.y -= m.scale.y * 0.035 * dip;
          m.u.plates.value.set(1 + 9 * Math.sin(a) + 14 * u, 2);
          shake = 2 * u;
          if (u > 0) rush(n, left + w * 0.5, py * (1 - u) + N1.ground * u + w * 0.7, H * mix(0.9, 0.62, u), 0.75 * u);
        }
        // what a turn stirs up, round his feet
        const spin = (f - AT.turn) / (AT.front + 2 - AT.turn);
        if (spin < 1)
          for (let i = 0; i < 4; i++) {
            const rx = F.w * far * (0.2 + 0.07 * i);
            const tilt = 0.2 + 0.03 * i;
            const at = -0.6 + spin * 5.4 - i * 0.55;
            const long = 2.3 * Math.sin(Math.PI * clamp(spin * 1.05));
            const pts = [];
            for (let k = 0; k <= 16; k++) {
              const th = at - (long * k) / 16;
              pts.push(onPage(px_ + Math.cos(th) * rx, py + F.w * far * (0.03 + 0.055 * i) - Math.sin(th) * rx * tilt));
            }
            above.line(pts, (t) => (1 - t) ** 0.8 * (10 - i * 1.6) * Math.sin(Math.PI * clamp(spin)) ** 0.6, [rgb.ink, GOLD, rgb.red, rgb.ink][i]);
          }
      }

      if (f >= AT.land) {
        // ---- he's down in front of us
        const g = f - AT.land;
        const drawn = f >= AT.drawn && f < AT.settle;
        const w = L.w * mix(1.32, 1, both((f - AT.settle + 1) / 12));
        const jolt = Math.exp(-g * 0.9);
        put(stand.live, { left: L.left - w * 0.03 + W * 0.02 * jolt, ground: L.ground - H * 0.02 * jolt, w, smear: 0.1 * (1 - out(g / 3, 2.4)), hold: 0.5, dice: n * 1.3 });
        stand.live.u.tone.value = drawn ? 0 : 0.5;
        stand.live.renderOrder = f < AT.drawn ? 33 : 9; // from the drawing on, the name's printed over him
        plates = drawn ? 0 : 1 + 14 * Math.exp(-g * 0.5);
        shake = 13 * Math.exp(-g * 0.55);
        const [cx, cy] = onGlass(L.left + w * 0.24, L.ground + w * 0.07);
        air.shade.value.set(cx + w * 0.06, cy, w * 0.34, 0.5 * clamp(g / 3));
        const age = g / FPS;
        air.dust.value.set(cx, cy, W * 0.55, clamp(1.3 - age * 1.5));
        air.age.value = age + 0.06;
        if (drawn) rush(Math.floor(n / 2), ...onGlass(0, 0), H * 0.6, 0.85);
        // the sword goes home. Click
        const c = f - AT.click;
        if (c > -1 && c < 5) starAt(L.left + w * 0.43, L.ground + w * 0.262, H * 0.17 * Math.sin((Math.PI * (c + 1)) / 6) ** 0.7, GOLD, rgb.paper);
        if (c > 0 && c < 4) rush(n, ...onGlass(L.left + w * 0.43, L.ground + w * 0.262), H * mix(0.25, 0.5, c / 4), 0.5 * (1 - c / 4.5));
        // the name's going home; he goes back to being ink, and then paper
        const after = (f - AT.split) / FPS;
        stand.live.u.drain.value = both(after / 0.26);
        stand.live.u.there.value = 1 - both((after - 0.16) / 0.62);
        air.shade.value.w *= stand.live.u.there.value;
        if (after > 0.8) stand.live.visible = false;
      }
    }

    for (const m of [stand.still, stand.live]) m.u.plates.value.set(plates, plates * 0.35);
    echoes.forEach((e, i) => {
      const m = stand.still;
      e.visible = ghost > 0 && m.visible;
      if (!e.visible) return;
      const k = i ? 6 : 12;
      e.position.set(m.position.x + k, m.position.y - k * 0.6, m.position.z);
      e.scale.copy(m.scale);
      e.rotation.copy(m.rotation);
      e.u.size.value.copy(m.u.size.value);
      e.u.smear.value.copy(m.u.smear.value);
      e.u.wave.value = m.u.wave.value;
      e.u.dens.value = ghost;
    });
    if (shake > 0.3) {
      camera.position.x += Math.sin(n * 12.9) * shake;
      camera.position.y += Math.cos(n * 7.7) * shake;
      camera.rotation.z += Math.sin(n * 5.1) * shake * 0.0007;
    }
    sky.visible = air.dust.value.w > 0 || air.shade.value.w > 0;
    under.done();
    above.done();
  }

  return {
    /** Every part once, unseen, so nothing's built while it's running. */
    warm() {
      for (const f of [AT.enter + 3, AT.look + 5, AT.coil + 3, AT.go + 4, AT.there + 1, AT.front, AT.land + 1, AT.drawn, AT.click + 2, 0]) this.render(f);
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
      whole.dispose();
      facing.dispose();
      outline.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
