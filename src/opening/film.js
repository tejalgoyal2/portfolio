import { token } from './colours';
import { built, context, picture, program } from '../gl/webgl';
import { pace } from '../life/pace';

/**
 * The opening, staged on the page itself, in one shot with no cuts. The name
 * stands on the page. He comes in from the right and skids to a stop beside it,
 * on the same line the letters stand on. A strip of the page opens for a look at
 * his face, one breath, and shuts to a hairline through the name. He draws back,
 * and then he goes: right to left, from one edge of the page to the other, on a beam
 * of light that opens out behind him. That's the moment the rest is there for, so it's
 * held: for a fifth of a second, with the blade halfway through the name, he all but
 * stands still. Then he's through, and skids to a stop well past the T with his back to it. Smoke comes in along the
 * way he came. Lightning jumps from his sword and opens a panel, the way a comic
 * leans in on what matters: his hands, and the sword going home. It's as quick as it
 * is in the shot itself, which has him landing with it all but there: a line of gold
 * light runs out from the guard, it clicks, and three frames go by that aren't like
 * the rest (a gold star on black, everything in red, everything in ink). The panel's
 * edge goes off like a shout, it snaps back to where it came from, and only now does
 * the name know it's been cut.
 *
 * There's no picture and no frame anywhere: he's been cut out of all of it.
 * clip.mp4 is his face, cropped to what's ever seen of it: his colours on the top
 * half, his outline, as a mask, on the bottom. stance.webp is him, whole, and
 * hands.webp the sword in his hands: shut, and in two halves, so it can slide.
 * What the footage hasn't got is made here out of what it has: `smear` holds a
 * slice of him and drags it out along the way he came, the way an animator would
 * paint it. The rest (the dots he's printed in, the panels, the smoke, the
 * lightning, the cut) is the page's own ink.
 *
 * One unit is one CSS pixel at z = 0, where the name is, so with the camera
 * square on it's exactly where the page has it. What's drawn on the glass is in
 * CSS pixels from the middle of the screen.
 *
 * On a screen that's taller than it's wide there's no room beside the name, so it's
 * set like a page of manga instead: the panel over the name, and him under it, big,
 * leaping up through the letters to cut them and landing on the other side.
 */
export const FPS = 24000 / 1001;
// the frame each part starts on
export const AT = { enter: 1, still: 10.5, look: 17, shut: 32, coil: 36, go: 43, held: 49.5, there: 65, hand: 65, slide: 66.5, click: 70.5, close: 78, split: 81, off: 86.5, last: 100.5 };
const FOV = 34;
const SLICES = 18; // the blocks of type are this many outlines deep
const GOLD = [1, 0.776, 0.11];
const COLD = [0.27, 0.87, 0.96]; // the blue in his lightning
const HOLD = 5; // frames he's held for, mid-cut
const SLOPE = '0.035'; // the cut climbs this much, going right (letterpress.js has the same line)
const FACE = [0, 52 / 1080, 1328 / 1920, 784 / 1080]; // the part of the shot that's in clip.mp4: left, bottom, width, height
// where each piece is in the shot (it's 1600 by 900), and on the sheet: x, y, w, h, x, y
const HANDS = { shut: [0, 0, 1600, 749, 0, 0], grip: [0, 143, 1000, 609, 0, 753], sheath: [836, 20, 762, 567, 1051, 753], sheet: [1813, 1362] };
// the panel over them, on the same shot, from its middle: six corners
const MIDDLE = [815, 420];
const corners = (points) => points.map(([x, y]) => [x - MIDDLE[0], MIDDLE[1] - y]);
const WIDE = corners([[150, 455], [318, 112], [1478, 74], [1632, 372], [1478, 706], [262, 762]]);
const TALL = corners([[404, 470], [462, 108], [1262, 66], [1330, 392], [1258, 790], [436, 742]]); // closer in, for a phone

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

const VS = `#version 300 es
precision highp float;
#define varying out
`;
const FS = `#version 300 es
precision highp float;precision highp int;
#define varying in
#define texture2D texture
out vec4 ink_;
#define gl_FragColor ink_
`;
// how much of a spot the ink covers, as a dot on a turned screen
const DOTS = `float dots(vec2 p,float cell,float k){vec2 g=mat2(.966,-.259,.259,.966)*p/cell;float r=length(fract(g)-.5),aa=fwidth(g.x)*1.1,w=sqrt(clamp(k,0.,1.))*.76;return smoothstep(w+aa,w-aa,r)*step(.004,k);}`;
const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`;
// the way a comic shades: dots of ink where it's dark, of paper where it's light
const TONE = `uniform vec3 ink,paper;uniform float tone,cell;
vec3 shade(vec3 c,vec2 q){float l=dot(c,vec3(.35,.5,.15)),n=dots(q,cell,clamp(.62-l*1.25,0.,.6)),w=dots(q+cell*.5,cell,clamp((l-.66)*.9,0.,.3));return mix(c,mix(mix(c*1.06,ink,n*.8),paper,w*.55),tone);}`;

// the strip that opens: how far a spot is inside it, in pixels
const SLIT = `uniform vec4 slit;uniform vec2 px,sweep;float within(){vec2 p=(gl_FragCoord.xy/px-.5)*slit.zw;float y=p.y-slit.x-p.x*float(${SLOPE});return min(slit.y-abs(y),(sweep.y*(p.x-y*.5)-sweep.x)*.9);}`;

// anything flat: `by` its size, `at` where its middle is, turned by `turn`
const FLAT_VS = `${VS}in vec2 position;uniform mat4 V;uniform vec3 at;uniform vec2 by;uniform float turn;varying vec2 u;
void main(){u=position+.5;vec2 p=position*by;float c=cos(turn),s=sin(turn);gl_Position=V*vec4(vec2(c*p.x-s*p.y,s*p.x+c*p.y)+at.xy,at.z,1.);}`;

// him, from the still
const HIM_FS = `${FS}${DOTS}${NOISE}${TONE}uniform sampler2D t;uniform vec2 size,plates;uniform float run;uniform vec3 smear;uniform float wave,clock;varying vec2 u;
float mask(vec2 p){vec2 q=step(vec2(0),p)*step(p,vec2(1));return q.x*q.y*texture2D(t,p).a;}
void main(){vec2 v=u;float a=1.;
if(smear.x>.002){// hold a slice of him and drag it out behind, each row as far as it likes
float x=v.x*(1.+smear.x),n=ns(vec2(smear.z*3.1,v.y*22.)),f=h2(vec2(floor(v.y*170.),floor(smear.z)));
float at=smear.y+.24*(n-.5)+.03*(f-.5),l=smear.x*(.4+.6*n);
if(x<at)v.x=x;
else if(x<at+l){float k=(x-at)/l;v.x=at+.05*k;a=smoothstep(.0,.12,.28+.85*f-k)*smoothstep(1.,.97,k*step(.5,f)+.0);}
else{v.x=x-l;a=1.-smoothstep(.3,.8,smear.x);}}
v.y+=wave*sin(v.x*11.+clock*13.)*smoothstep(.35,.9,v.x)*smoothstep(.3,.6,v.y);
a*=mask(v);if(a<.01)discard;
vec2 q=v*size;float k=smoothstep(0.,1.,(size.x-q.x)/max(run,.001));
a*=mix(dots(q,cell,k),1.,smoothstep(.8,1.,k));// (never whole, a dot, if it's a small one: so it goes over to plain gradually)
if(a<.01)discard;
vec2 o=plates/size;vec3 c=vec3(texture2D(t,v+o).r,texture2D(t,v).g,texture2D(t,v-o).b);
gl_FragColor=vec4(shade(c,q),a);}`;

// his face, from the clip, through the strip
const FACE_FS = `${FS}${DOTS}${TONE}${SLIT}uniform sampler2D t;uniform vec2 size,plates;varying vec2 u;const vec4 F=vec4(${FACE.map((v) => v.toFixed(6))});
vec2 on(vec2 p){p=(p-F.xy)/F.zw;return vec2(p.x,clamp(p.y,.002,.998));}
vec3 pic(vec2 p){p=on(p);return texture2D(t,vec2(p.x,.5+p.y*.5)).rgb;}
void main(){if(within()<0.)discard;vec2 m=on(u);float a=step(0.,m.x)*step(m.x,1.)*smoothstep(.08,.92,texture2D(t,vec2(m.x,m.y*.5)).g);if(a<.01)discard;
vec2 o=plates/size;gl_FragColor=vec4(shade(vec3(pic(u+o).r,pic(u).g,pic(u-o).b),u*size),a);}`;

// the sword in his hands: a piece of the sheet. It's kept inside the panel, except along the
// top (`edge`: the sides that hold it, each a line a·x+b·y<c), where it breaks out
const HANDS_VS = `${VS}in vec2 position;uniform mat4 V;uniform vec4 box,on;uniform vec2 mid;uniform float k,turn;varying vec2 u,p;
void main(){vec2 q=position+.5;u=on.xy+q*on.zw;p=box.xy+q*box.zw;float c=cos(turn),s=sin(turn);gl_Position=V*vec4(mid+k*vec2(c*p.x-s*p.y,s*p.x+c*p.y),0.,1.);}`;
const HANDS_FS = `${FS}${DOTS}${TONE}uniform sampler2D t;uniform vec3 edge[6];uniform vec2 plates;uniform float k,lit;uniform vec3 duo;varying vec2 u,p;
void main(){float d=1e4;for(int i=0;i<6;i++)d=min(d,edge[i].z-dot(edge[i].xy,p));float a=smoothstep(-.6,.6,d*k)*texture2D(t,u).a;if(a<.01)discard;
vec3 c=vec3(texture2D(t,u+plates).r,texture2D(t,u).g,texture2D(t,u-plates).b);c=shade(c,p*k);gl_FragColor=vec4(mix(c,mix(ink,duo,step(.42,dot(c,vec3(.35,.5,.15)))),min(lit,1.)),a);}`;

// flat shapes in the page's own colours. `kind` 1 is the panel's ground: red, darker to the
// edges, with everything in it rushing in on the sword. `lit`: for a blink, when it clicks, it's
// black (3), then ink and red (2), then ink and paper (1)
const SHAPE_VS = `${VS}in vec2 position;uniform mat4 V;varying vec2 p;void main(){p=position;gl_Position=V*vec4(position,0.,1.);}`;
const SHAPE_FS = `${FS}${DOTS}${NOISE}uniform vec3 c,ink,paper,red,duo;uniform vec4 look;uniform float kind,cell,seed,lit;varying vec2 p;
void main(){if(kind<.5){gl_FragColor=vec4(c,1.);return;}
if(kind>1.5){gl_FragColor=vec4(mix(c,ink,dots(p,cell,.16)),1.);return;}
vec2 d=(p-look.xy)/look.zw;float r=length(d),a=atan(d.y,d.x)*20.,n=ns(vec2(a,seed))*.7+ns(vec2(a*3.1,seed+7.))*.3;
vec3 k=mix(red,ink,dots(p,cell*1.35,clamp((r-.62)*.62,0.,.5))*.92);
float w=smoothstep(.30,.95,r);k=mix(k,ink,smoothstep(.7,.72,n+.13*w-.05)*step(.34+.3*n,r));
k=mix(k,paper,step(.86,ns(vec2(a*1.7+40.,seed+3.)))*step(.5,r)*.95);
if(lit>2.5)k=ink;// the star's
else if(lit>1.5)k=mix(ink,red,step(.62,n+.1*w)*step(.3,r)*.8);
else if(lit>.5)k=mix(paper,ink,step(.60,n+.1*w)*step(.22,r));
gl_FragColor=vec4(k,1.);}`;

const TYPE_VS = `${VS}in vec2 position;uniform mat4 V;uniform vec4 home;uniform float wind,clock,hit,deep,first;uniform vec2 pass;uniform vec3 face,side;varying vec2 u,at;varying vec3 c;varying float top;
void main(){float i=first+float(gl_InstanceID),n=float(${SLICES});u=position+.5;at=position*home.zw;vec3 p=vec3(at,-deep*(1.-i/n));
top=step(n-.5,i);c=mix(side*(.55+.45*i/n),face,top);
p.x-=wind*(.55+.45*sin(p.x*.012+clock*9.))*(p.y*.012+.6);p.y+=wind*.22*sin(p.x*.016+clock*11.);
// the cut going through: each letter's lifted as it's passed, and rings after
float d=p.x-pass.x;float w=pass.y;
p.y+=hit*(exp(-d*d/(w*w))*.9+step(0.,d)*exp(-d/(w*3.2))*sin(d/w*2.6)*.5);p.x-=hit*exp(-d*d/(w*w))*.7;
gl_Position=V*vec4(p.xy+home.xy,p.z,1.);}`;
// `lamp`: how far back the light he's on goes, and how wide it is; a letter in it is ink again.
// `cut`: a hair of red along the line, as far as it's got. Where the strip is open, the name's paper
const TYPE_FS = `${FS}${SLIT}uniform sampler2D t;uniform vec3 paper,red,line,ink,lamp;uniform float cut,tip;varying vec2 u,at;varying vec3 c;varying float top;
void main(){float a=texture2D(t,u).a;if(a<.02)discard;vec3 k=c;
if(top>.5)k=mix(k,paper,smoothstep(-.7,.7,within()));
float g=(at.x-tip)/max(lamp.x,1.);if(top>.5&&lamp.y>0.&&g>0.)k=mix(k,ink,smoothstep(1.,-1.,abs(at.y-(line.x+line.y*(at.x-line.z)))-lamp.y*(.03+.97*pow(g,.72))));
float d=abs(at.y-(line.x+line.y*(at.x-line.z)));k=mix(k,red,cut*step(tip,at.x)*smoothstep(1.9,.8,d));
gl_FragColor=vec4(k,a);}`;

// a sheet of the glass: only as much of it as there's anything on (`area`: left, bottom, right, top)
const SHEET_VS = `${VS}in vec2 position;uniform mat4 V;uniform vec4 area;varying vec2 p;void main(){p=mix(area.xy,area.zw,position+.5);gl_Position=V*vec4(p,0.,1.);}`;
// the strip: a field of the page's red with the air rushing through it, and his breath
const STRIP_FS = `${FS}${DOTS}${NOISE}${SLIT}uniform vec3 ink,paper,red;uniform vec4 breath;uniform float cell,clock,age;uniform vec3 trim;uniform vec3 gold;varying vec2 p;
void main(){float w=within();
if(w<0.){// two thin strips alongside it, running the other way
float y=p.y-slit.x-p.x*float(${SLOPE}),d=abs(y)-slit.y-trim.z;
if(slit.y<2.||d<0.||d>trim.x||sweep.y*(p.x-y*.5)>trim.y)discard;
gl_FragColor=vec4(y>0.?mix(gold,ink,dots(p,cell,.16)):ink,1.);return;}
vec3 c=red;c=mix(c,ink,dots(p,cell*1.5,clamp(.34-w/slit.y*.34,0.,.34))*.9);
float r=floor(p.y/5.),s=h2(vec2(r,3.)),x=p.x+clock*(1500.+2600.*s);
float l=smoothstep(.72,.74,ns(vec2(x*.0021+s*40.,r)))*step(.62,s);c=mix(c,mix(ink,paper,step(.86,s)),l*.85);
vec2 d=p-breath.xy;float bx=-d.x-d.y*.1,n=ns(vec2(bx*.011-age*3.2,d.y*.02+age))*.65+ns(vec2(bx*.03-age*6.,d.y*.045))*.35;
float b=exp(-pow(d.y/(breath.z*.04+bx*.2),2.))*smoothstep(0.,breath.z*.05,bx)*smoothstep(age*breath.z*2.6,age*breath.z*1.4,bx)*smoothstep(.28,.7,n)*breath.w;
c=mix(c,paper,dots(p,cell,b*.85));
c=mix(c,ink,smoothstep(5.,3.6,w));gl_FragColor=vec4(c,1.);}`;

// the dust off his feet, and his shadow: dots, like everything
const AIR_FS = `${FS}${DOTS}${NOISE}uniform vec3 ink;uniform vec4 dust,shade;uniform float age,cell;varying vec2 p;
void main(){float k=0.;
if(dust.w>0.){vec2 d=(p-dust.xy)/dust.z;float x=d.x+.05,n=ns(vec2(x*7.-age*3.,d.y*9.))*.7+ns(d*22.)*.3;
k=exp(-pow((d.y-.02)/(.025+max(x,0.)*.2),2.))*smoothstep(-.03,.02,x)*smoothstep(age*2.6,age*1.2,x)*smoothstep(.25,.7,n)*dust.w;}
if(shade.w>0.){vec2 d=(p-shade.xy)/vec2(shade.z,shade.z*.1);k=max(k,(1.-smoothstep(.35,1.,length(d)))*shade.w);}
if(k<.004)discard;gl_FragColor=vec4(ink,dots(p,cell,k));}`;

// and the smoke that comes in behind him: `wake` is where he is, the ground, how tall
// the page is and how thick it lies; `air` the time, how far it's been blown, and how
// long he's been standing there. It rises and thins with the time since he went by
const FOG_FS = `${FS}${DOTS}${NOISE}uniform vec3 tint,air;uniform vec4 wake;uniform float cell;varying vec2 p;
void main(){float h=wake.z,x=p.x-wake.x,y=p.y-wake.y,t=max(x,0.)/(h*3.)+air.z;
float up=h*(.05+.24*sqrt(t))*(.55+.9*ns(vec2((p.x+air.y)/h*2.1,air.x*.35)));
if(y>up)discard;
vec2 q=vec2((p.x+air.y)/h*3.6-air.x*.3,y/h*5.8-air.x*.62);
q+=.7*vec2(ns(q*.7+air.x*.5),ns(q*.7+19.-air.x*.4));
float n=ns(q)*.55+ns(q*2.1+7.)*.3+ns(q*4.4-3.)*.15;
float k=smoothstep(-.13*h,.02*h,y+.1*h*(n-.5))*(1.-smoothstep(up*.1,up,y))*smoothstep(.36,.74,n)*exp(-t*.62)*smoothstep(-.03*h,.08*h,x)*wake.w;
if(k<.006)discard;gl_FragColor=vec4(tint,dots(p,cell,k));}`;

const INK_VS = `${VS}in vec2 position;in vec3 colour;uniform mat4 V;varying vec3 c;void main(){c=colour;gl_Position=V*vec4(position,0.,1.);}`;
const INK_FS = `${FS}varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}`;

/** Shapes in flat ink, redrawn every frame: `line` is a stroke as wide as it's told at each point. */
class Ink {
  constructor(gl, max) {
    this.gl = gl;
    this.max = max;
    this.data = new Float32Array(max * 5);
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
    this.n = 0;
  }
  point(x, y, c) {
    if (this.n >= this.max) return;
    const i = this.n++ * 5;
    this.data[i] = x;
    this.data[i + 1] = y;
    this.data[i + 2] = c[0];
    this.data[i + 3] = c[1];
    this.data[i + 4] = c[2];
  }
  line(points, width, c) {
    let was = null;
    const last = points.length - 1;
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)];
      const [bx, by] = points[Math.min(last, i + 1)];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const w = width(i / last) / 2;
      const [nx, ny] = [(-(by - ay) / l) * w, ((bx - ax) / l) * w];
      const now = [x + nx, y + ny, x - nx, y - ny];
      if (was) {
        this.point(was[0], was[1], c);
        this.point(was[2], was[3], c);
        this.point(now[0], now[1], c);
        this.point(was[2], was[3], c);
        this.point(now[2], now[3], c);
        this.point(now[0], now[1], c);
      }
      was = now;
    });
  }
  /** What's between two lines, point for point. */
  band(a, b, c) {
    for (let i = 1; i < a.length; i++) for (const p of [a[i - 1], b[i - 1], a[i], b[i - 1], b[i], a[i]]) this.point(p[0], p[1], c);
  }
  /** Whatever's been drawn since it was last asked, on the screen. */
  print() {
    if (!this.n) return;
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 5);
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
  }
}

/** The same outline, `d` further out all the way round (its points go clockwise). */
function wider(points, d) {
  const n = points.length;
  return points.map(([x, y], i) => {
    const [ax, ay] = points[(i + n - 1) % n];
    const [bx, by] = points[(i + 1) % n];
    const la = Math.hypot(x - ax, y - ay) || 1;
    const lb = Math.hypot(bx - x, by - y) || 1;
    const [px, py] = [-(y - ay) / la, (x - ax) / la];
    const [qx, qy] = [-(by - y) / lb, (bx - x) / lb];
    const k = d / Math.max(0.36, 1 + px * qx + py * qy); // (a point's kept from running off)
    return [x + (px + qx) * k, y + (py + qy) * k];
  });
}

/** Six corners and the sides between them, pushed out into points as `burst` goes up. */
function shout(corners, burst, seed) {
  const pts = [];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy);
    const [nx, ny] = [-dy / l, dx / l];
    const r = Math.hypot(...a);
    const k = burst * (70 + 60 * chance(seed + i));
    pts.push([a[0] + (a[0] / r) * k, a[1] + (a[1] / r) * k]);
    const m = l > 700 ? 8 : 4; // in, out, in: the long sides get more of them
    for (let j = 1; j < m; j++) {
      const far = burst * (j % 2 ? -14 : 46 + 58 * chance(seed + i * 9 + j));
      const t = (j + (j % 2 ? 0 : (chance(seed + i * 5 + j * 3) - 0.5) * 0.5 * burst)) / m;
      pts.push([a[0] + dx * t + nx * far, a[1] + dy * t + ny * far]);
    }
  });
  return pts;
}

/** How much of its sharpness a screen keeps, when its hardest frame takes `ms` to draw. All of it, if there's time. */
const LEAST = 0.42;
export const easing = (ms) => (ms <= 11 ? 1 : Math.max(LEAST, Math.sqrt(9 / ms)));

const GRID = [160, 4]; // how finely the name's cut up, so the wind can bend it
const blank = (gl, w, h) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

/**
 * Everything that doesn't depend on the page: the shaders and the pictures. Done
 * once, ahead of time, a piece at a time; `shoot` is then quick, and can be done
 * again whenever the opening's asked for again.
 */
export async function develop({ stance, hands }) {
  const gl = context({ antialias: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL2');
  const { canvas } = gl;
  const P = {
    him: program(gl, FLAT_VS, HIM_FS, ['position']),
    face: program(gl, FLAT_VS, FACE_FS, ['position']),
    hands: program(gl, HANDS_VS, HANDS_FS, ['position']),
    shape: program(gl, SHAPE_VS, SHAPE_FS, ['position']),
    type: program(gl, TYPE_VS, TYPE_FS, ['position']),
    strip: program(gl, SHEET_VS, STRIP_FS, ['position']),
    air: program(gl, SHEET_VS, AIR_FS, ['position']),
    fog: program(gl, SHEET_VS, FOG_FS, ['position']),
    ink: program(gl, INK_VS, INK_FS, ['position', 'colour']),
  };
  await built(gl, Object.values(P));
  if (!Object.values(P).every((p) => p.ok())) throw new Error('no shaders');
  const still = picture(gl, stance);
  await new Promise((r) => setTimeout(r));
  const sheet = picture(gl, hands, { sharp: true });
  const clip = picture(gl, null);
  blank(gl, 2, 2);

  const mesh = (points, dynamic = 0) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, dynamic || new Float32Array(points), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return { vao, buffer };
  };
  const quad = mesh([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);
  const [gx, gy] = GRID;
  const grid = mesh(Array.from({ length: (gx + 1) * (gy + 1) }, (_, i) => [(i % (gx + 1)) / gx - 0.5, Math.floor(i / (gx + 1)) / gy - 0.5]).flat());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  const order = [];
  for (let y = 0; y < gy; y++)
    for (let x = 0; x < gx; x++) {
      const i = y * (gx + 1) + x;
      order.push(i, i + 1, i + gx + 1, i + 1, i + gx + 2, i + gx + 1);
    }
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const loose = mesh(null, 128 * 8);
  const under = new Ink(gl, 6000);
  const above = new Ink(gl, 12000);
  const kit = { gl, P, still, sheet, clip, quad, grid, count: order.length, loose, under, above };

  // A graphics card only finishes building a shader the first time it's used, and in some
  // browsers that takes most of a second. So it's all been drawn once, tiny and unseen,
  // before there's anything on the page to hold up
  const [w, h] = [window.innerWidth, window.innerHeight];
  const nobody = { canvas: Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), x: w * 0.3, y: h * 0.45, w: w * 0.4, h: h * 0.1, cap: h * 0.08, base: h * 0.54, line: { x: w / 2, y: h / 2, slope: -0.035 } };
  const dry = shoot(kit, { video: { readyState: 0 }, name: nobody, scale: 0.05 });
  for (const f of [AT.look + 5, AT.go + 4, AT.slide + 3, AT.click + 2.5]) {
    dry.render(f);
    await new Promise((r) => setTimeout(r));
  }
  dry.drop();
  return {
    canvas,
    alive: () => !gl.isContextLost(),
    /** Give all of it back. */
    release: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
    shoot: (what) => shoot(kit, what),
  };
}

function shoot({ gl, P, still, sheet, clip, quad, grid, count, loose, under, above }, { video, name, scale = 1 }) {
  const { canvas } = gl;
  const W = document.documentElement.clientWidth; // (less than the window's, where there's a scrollbar)
  const H = window.innerHeight;
  // sharp enough for print dots, and never more than 3.2 million pixels to fill
  const ratio = Math.min(pace.level ? 1 : 1.5, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(3.2e6 / (W * H))));
  let ease = scale; // (less than all of it only where it couldn't keep up: see `warm`)
  const rgb = { ink: token('--ink'), paper: token('--paper'), red: token('--red') };
  const D = H / 2 / Math.tan((FOV / 2) * (Math.PI / 180));
  const tall = H > W * 1.05;
  const U = Math.min(H, W * 1.15); // what sizes go by: the height, unless it's narrower than that
  const cell = Math.max(tall ? 4 : 5, U / 135);
  const outline = picture(gl, name.canvas, { sharp: true });

  // ---- what every shader's told, whether it asks or not
  const all = { ...rgb, cell, clock: 0, slit: [0, 0, W, H], sweep: [0, 1], px: [1, 1] };
  const { slit, sweep, px } = all;
  const fit = () => {
    px[0] = canvas.width = Math.floor(W * ratio * ease);
    px[1] = canvas.height = Math.floor(H * ratio * ease);
  };
  fit();
  const GLASS = new Float32Array([2 / W, 0, 0, 0, 0, 2 / H, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
  const PAGE = new Float32Array(16);
  const tell = (p, values) => {
    for (const k in values) {
      const at = p.u(k);
      if (at === null) continue;
      const v = values[k];
      if (typeof v === 'number') gl.uniform1f(at, v);
      else if (v.length === 2) gl.uniform2fv(at, v);
      else if (v.length === 3) gl.uniform3fv(at, v);
      else if (v.length === 4) gl.uniform4fv(at, v);
      else if (v.length === 18) gl.uniform3fv(at, v);
      else gl.uniformMatrix4fv(at, false, v);
    }
  };
  const load = (p, values, on = GLASS) => {
    gl.useProgram(p.p);
    tell(p, all);
    tell(p, values);
    gl.uniformMatrix4fv(p.u('V'), false, on);
    return p;
  };
  const square = () => {
    gl.bindVertexArray(quad.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // ---- the camera: it only ever moves, and turns a little left or right, or tips
  const cam = { x: 0, y: 0, z: D, turn: 0, tip: 0, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };
  const aim = (x, y, z, turn, tip) => {
    const [c, s, C, S] = [Math.cos(turn), Math.sin(turn), Math.cos(tip), Math.sin(tip)];
    const [X, Y, Z] = [[c * C, S, -s * C], [-c * S, C, s * S], [s, 0, c]];
    Object.assign(cam, { x, y, z, turn, tip, X, Y, Z });
    const far = (A) => -(A[0] * x + A[1] * y + A[2] * z);
    const [fx, fy] = [D / (W / 2), D / (H / 2)];
    for (let i = 0; i < 3; i++) PAGE.set([X[i] * fx, Y[i] * fy, 0, -Z[i]], i * 4);
    PAGE.set([far(X) * fx, far(Y) * fy, 0, -far(Z)], 12);
  };
  /** Where something on the page is seen, on the glass. */
  const onGlass = (x, y, z = 0) => {
    const [dx, dy, dz] = [x - cam.x, y - cam.y, z - cam.z];
    const along = (A) => A[0] * dx + A[1] * dy + A[2] * dz;
    const k = -D / along(cam.Z);
    return [along(cam.X) * k, along(cam.Y) * k];
  };
  /** And from the glass to the page behind it, for what's drawn in the page's own ink. */
  const onPage = (x, y) => {
    const way = (i) => cam.X[i] * x + cam.Y[i] * y - cam.Z[i] * D;
    const k = -cam.z / way(2);
    return [cam.x + way(0) * k, cam.y + way(1) * k];
  };

  // ---- the name as blocks of type: its outline, stacked, red all the way down
  const home = { x: name.x + name.w / 2 - W / 2, y: H / 2 - (name.y + name.h / 2) };
  const type = {
    home: [home.x, home.y, name.w, name.h],
    line: [H / 2 - name.line.y - home.y, -name.line.slope, name.line.x - W / 2 - home.x],
    side: rgb.red,
    face: rgb.ink,
    cut: 0,
    tip: 0,
    wind: 0,
    hit: 0,
    deep: 0,
    first: 0,
    lamp: [0, 0, 0],
    pass: [0, name.cap * 0.8],
  };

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
  const bolt = (seed, a, b, w, jag, forks = 2, c = GOLD) => {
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
      bolt(seed + 100 + i * 17, s, [s[0] + Math.cos(a2) * len, s[1] + Math.sin(a2) * len], w * 0.5, jag * 0.45, 0, c);
    }
    above.line(pts, (t) => w * thin(t) + 4.5, rgb.ink);
    above.line(pts, (t) => w * thin(t), c);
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
  /** The light he goes in on: a wedge from the point of the blade back to the edge of the page, its edges torn. */
  const beam = (n, nose, wide) => {
    const steps = 46;
    const far = W * 0.75 - nose;
    if (far < W * 0.02) return;
    const edge = (side, k) => {
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        // teeth, swept back, that run along it
        const tooth = ((t * 9 + chance(n + side) + chance(Math.floor(t * 9) + n * 3 + side * 7) * 0.6) % 1) * (0.25 + 0.75 * chance(Math.floor(t * 9) * 1.3 + n + side));
        const h = wide * k * (0.03 + 0.97 * t ** 0.72) * (0.82 + 0.3 * tooth) + (k < 1 ? 0 : 2);
        const x = nose + far * t;
        pts.push(onGlass(x, lineY(x) + side * h));
      }
      return pts;
    };
    for (const [k, c] of [[1.07, rgb.red], [1, GOLD], [0.76, rgb.paper]]) under.band(edge(1, k), edge(-1, k), c);
    // and streaks of the cold in it
    for (let i = 0; i < 4; i++) {
      const y = (chance(n * 1.9 + i) - 0.5) * wide * 1.05;
      const [a, b] = [0.12 + 0.3 * chance(n + i * 3), 0.6 + 0.4 * chance(n * 2.3 + i)];
      const at = (t) => onGlass(nose + far * t, lineY(nose + far * t) + y * t ** 0.72);
      under.line([at(a), at((a + b) / 2), at(b)], (t) => wide * 0.1 * Math.sin(Math.PI * t), COLD);
    }
  };
  const starAt = (x, y, r, c1, c2) => {
    for (const [k, c] of [[1.12, rgb.ink], [1, c1], [0.62, c2]]) {
      const w = r * 0.13 * k + (c === rgb.ink ? 4 : 0);
      above.line([[x - r * 1.7 * k, y], [x, y], [x + r * 1.7 * k, y]], (t) => w * (1 - Math.abs(t - 0.5) * 2), c);
      above.line([[x, y - r * k], [x, y], [x, y + r * k]], (t) => w * (1 - Math.abs(t - 0.5) * 2), c);
    }
  };

  // ---- where everything stands
  const line = H / 2 - name.base; // what the letters stand on, and beside them, so does he
  const right = name.x + name.w - W / 2;
  const SQUARE = [0, 0, D, 0];
  const S = { foot: 0.968, z: D * 0.08 }; // where he waits
  const F = {}; // where he stops: clear of the T, all of him
  let RIGHT; // the page moves over so there's room for him
  let LEFT; // then goes with him, to show both, square on, and down a little, for there's something to come over the name
  if (tall) {
    Object.assign(S, { w: W * 1.12, left: -W * 0.05, ground: line - W * 0.56 });
    Object.assign(F, { w: W * 0.98, left: -W * 0.5, ground: line - W * 0.54 });
    RIGHT = [W * 0.05, -H * 0.03, D * 1.04, 0.03];
    LEFT = [0, H * 0.03, D, 0];
  } else {
    S.w = Math.min(W * 0.53, H * 0.88);
    Object.assign(S, { left: right + W * 0.004 - S.w * 0.06, ground: line });
    F.w = S.w * 0.72;
    Object.assign(F, { left: name.x - W / 2 - F.w * 1.04, ground: line });
    RIGHT = [W * 0.178, H * 0.05, D * 1.05, 0.05];
    LEFT = [(F.left + right) / 2, H * 0.075, D * Math.max(1, ((right - F.left) * 1.1) / W), 0];
  }
  const near = D / LEFT[2];
  const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  // the cut, start to finish: off the mark, through the name, and the skid
  const HELD = AT.held - AT.go;
  const PACE = AT.there - AT.go - HOLD;
  const going = (e) => {
    const [a, b] = [HELD / PACE, 0.045]; // where he's got to, and how far he creeps while he's held
    if (e < HELD) return e / PACE;
    if (e < HELD + HOLD) return a + b * out((e - HELD) / HOLD, 2);
    return a + b + ((e - HELD - HOLD) / (AT.there - AT.go - HELD - HOLD)) * (1 - a - b);
  };
  const run = (t) => (t <= 0 ? 0 : t < 0.62 ? 0.78 * (t / 0.62) ** 1.35 : 0.78 + 0.22 * out((t - 0.62) / 0.38, 2.2));

  // ---- him: whole, from the still
  const him = { on: false, over: false, at: [0, 0, 0], by: [1, 1], size: [1, 1], smear: [0, 0.4, 0], plates: [1, 0.35], wave: 0, tone: 0.5, turn: 0, run: S.w * 0.16 };
  /** Stand him somewhere: his left edge, the height of the ground, how wide; `foot` is how far down the picture his feet are. */
  const put = ({ left, ground: low, w, z = 0, foot = 1, smear = 0, hold = 0.4, dice = 0 }) => {
    const h = (w * 9) / 16;
    him.on = true;
    him.at = [left + (w * (1 + smear)) / 2, low + (foot - 0.5) * h, z];
    him.by = [w * (1 + smear), h];
    him.size = [w, h];
    him.smear = [smear, hold, dice];
  };

  // ---- the panel: over the name, as big as there's room for, and joined to his sword
  const PANEL = tall ? TALL : WIDE;
  const head = (line + name.cap - LEFT[1]) * near; // the top of the letters, on the glass, by then
  const box = { left: PANEL[0][0], right: PANEL[3][0], low: PANEL[tall ? 4 : 5][1], high: MIDDLE[1] - 27 };
  const room = (H * 0.47 - head - H * 0.02) / (box.high - box.low);
  if (tall) {
    box.k = Math.min((W * 0.9) / (box.right - box.left), room);
    box.y = head + H * 0.035 - box.low * box.k;
    box.x = (-(box.left + box.right) / 2) * box.k;
  } else {
    box.k = Math.min((W * 0.68) / (box.right - box.left), Math.max((H * 0.34) / 688, room));
    box.y = H * 0.47 - box.high * box.k;
    box.x = Math.min((home.x - LEFT[0]) * near, W * 0.47 - box.right * box.k);
  }
  const snug = tall ? 0.93 : 0.88; // (it's there for him, not the other way round)
  if (!tall) box.y -= box.low * box.k * (1 - snug) * -0.35;
  box.k *= snug;
  // (his hands, if the way there's clear of the name; the sash he wears it in, if it isn't)
  const [sx, sy] = tall ? [0.2, 0.31] : [0.5, 0.33];
  const sword = [(F.left + F.w * sx - LEFT[0]) * near, (F.ground + F.w * sy - LEFT[1]) * near];
  // the sides that hold the picture in: all but the top one, where there's room to break out
  const sides = [0, tall ? 1 : 0, 2, 3, 4, 5].map((i) => {
    const [a, b] = [PANEL[i], PANEL[(i + 1) % 6]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    return [...n, n[0] * a[0] + n[1] * a[1]];
  });
  const close = { on: false };

  /** The strip opens along the cut: `since` frames ago, and it's `gone` shut again. Says how open it is. */
  const strip = { on: false, trim: [0, 0, 0], breath: [0, 0, 0, 0], age: 0 };
  const panel = (since, gone, tall) => {
    const open = gone > 0 ? 1 - both(gone) : over(since / 5, 0.9);
    strip.on = since > 0 && open > 0.003;
    if (!strip.on) return 0;
    const [ax, ay] = onGlass(-W / 2, lineY(-W / 2));
    const [bx, by] = onGlass(W / 2, lineY(W / 2));
    slit[0] = mix(ay, by, -ax / (bx - ax)) + H * 0.035 * open;
    slit[1] = H * tall * open + 1.2;
    sweep[0] = mix(W * 0.62, -W * 0.75, out(since / 5, 2.2));
    strip.trim = [H * 0.02 * open, mix(-W * 0.75, W * 0.75, out((since - 1.5) / 6, 2.4)), H * 0.018 * open];
    return open;
  };
  const face = { on: false, at: [0, 0, 0], by: [1, 1], size: [1, 1], plates: [0, 1], turn: 0, tone: 0.5 };
  const dust = { dust: [0, 0, 0, 0], shade: [0, 0, 0, 0], age: 0 };
  const fog = { tint: rgb.ink, wake: [0, 0, 0, 0], air: [0, 0, 0] };
  let dark = false;

  /** Everything, set for frame `f` (between frames too: it all moves at the screen's own rate). */
  function pose(f) {
    const n = Math.floor(f + 1e-4);
    all.clock = f / FPS;
    him.on = him.over = face.on = strip.on = close.on = dark = false;
    him.wave = 0;
    type.face = rgb.ink;
    type.cut = type.wind = type.hit = type.lamp[1] = 0;
    slit[1] = -9; // shut
    dust.dust[3] = dust.shade[3] = strip.breath[3] = fog.wake[3] = 0;
    let shake = 0;
    let plates = 1;

    // ---- the camera: over to him, and along with him, and there it stays
    const along = both((f - AT.go - 2) / 19);
    const strike = f < AT.held - 1 ? 0 : both((f - AT.held + 1) / 2) * (1 - both((f - AT.held - HOLD + 0.5) / 3)); // the hold: leaning in on the blade
    const c = between(between(SQUARE, RIGHT, both((f + 1) / 9)), LEFT, along);
    c[2] -= D * 0.035 * both((f - AT.still) / 20) * (1 - along); // leaning in while he waits
    c[2] -= D * (tall ? 0.07 : 0.13) * strike;
    c[1] += (lineY(0) - c[1]) * 0.35 * strike;
    aim(c[0], c[1], c[2], c[3], 0);
    type.deep = name.cap * 0.4 * both(f / 9) * (1 - both((f - AT.hand + 4) / 14));

    if (f < AT.go) {
      // ---- in from the right, too fast to see, and he skids to a stop
      const q = (f - AT.enter) / (AT.still - AT.enter);
      const x = (t) => Math.max(W * 0.8, S.w * 0.9) * (1 - over(t, 0.55)) - S.w * 0.02 * Math.sin(Math.PI * clamp(t));
      if (q > 0) {
        const lag = Math.max(0, x(clamp(q) - 0.3) - x(q));
        const smear = q < 1 ? clamp((lag / S.w) * 1.3, 0, 2.2) * (1 - clamp(q) ** 3) : 0;
        const wind = clamp(1 - (f - AT.still) / 9);
        // waiting: he sinks into it, a breath at a time; then he gathers himself, and draws back
        const breath = Math.sin(((f - AT.still) / 20) * Math.PI) * (f > AT.still ? 1 : 0);
        const coil = both((f - AT.coil) / 6);
        put({ left: S.left + x(q) + W * 0.075 * coil, ground: S.ground - U * 0.004 * breath, w: S.w * (1 + 0.015 * breath + 0.01 * coil), z: S.z + D * 0.24 * (1 - out(q)), foot: S.foot, smear, hold: 0.42, dice: n * 1.7 });
        him.by[1] *= 1 - 0.05 * coil;
        him.at[1] -= him.by[1] * 0.024 * coil;
        him.wave = 0.004 + 0.03 * wind * (q > 0.5 ? 1 : 0);
        plates = 1 + 10 * (1 - clamp(q)) + 3 * coil;
        const [fx, fy] = onGlass(S.left + x(q) + S.w * 0.37, S.ground, S.z);
        dust.shade = [fx + S.w * 0.2, fy - 2, S.w * 0.62, 0.5 * clamp(q * 2 - 1)];
        const age = (f - 5) / FPS;
        dust.dust = [fx, fy, W * 0.42, f > 5 ? clamp(1.25 - age * 1.9) : 0];
        dust.age = Math.max(0, age) + 0.05;
      }
      gust(f, clamp(1 - Math.abs(f - 5) / 9));
      type.wind = 22 * clamp(f / 5) * clamp((15 - f) / 8);
      shake = q > 0.55 ? 9 * Math.exp(-(f - 7) * 0.45) : 0;

      // ---- the strip: his face, one breath over the name, and shut
      const since = f - AT.look;
      const open = panel(since, (f - AT.shut) / 3.6, 0.235);
      const hair = f >= AT.shut + 3 ? clamp((AT.go + 1 - f) / 3) : 0;
      if (open) {
        const t = since / (AT.shut + 3 - AT.look);
        const w = Math.max(W * 0.86, H * 1.35) * mix(1, 1.1, t);
        const h = (w * 9) / 16;
        const [ex, ey] = [W * 0.215 - W * 0.04 * t + W * 0.5 * (1 - out(since / 7, 3)), slit[0]];
        Object.assign(face, { on: true, at: [ex + 0.17 * w, ey + 0.09 * h, 0], by: [w, h], size: [w, h], plates: [2 + 12 * (1 - clamp(open)), 1] });
        const b = (since - 7) / FPS;
        strip.breath = [ex - 0.03 * w, ey - 0.13 * h, H, b > 0 ? clamp(b * 9) * (1 - clamp((b - 0.36) / 0.14)) : 0];
        strip.age = Math.max(0, b) + 0.03;
        if (b > 0) type.wind = 26 * out(b / 0.14) * (1 - both((b - 0.3) / 0.16));
      }
      if (hair > 0) above.line([[-W, lineY(-W)], [W, lineY(W)]], () => 1.6 * hair + 0.4, rgb.red);

      // ---- not a sound
      if (f > AT.coil) {
        const k = (f - AT.coil) / (AT.go - AT.coil);
        const back = W * 0.075 * both(k * 1.1);
        const [cx, cy] = onGlass(S.left + S.w * 0.3 + back, S.ground + S.w * 0.24);
        rush(n, cx, cy, U * mix(0.95, 0.5, out(k)), 0.5 + 0.4 * k);
        for (let i = 0; i < 2; i++) {
          const a = chance(n * 5 + i) * Math.PI * 2;
          const [hx, hy] = [S.left + S.w * 0.31 + back, S.ground + S.w * 0.3];
          const r = S.w * 0.17;
          bolt(n * 7 + i * 3, [hx + Math.cos(a) * r * 0.4, hy + Math.sin(a) * r * 0.4], [hx + Math.cos(a + 0.7) * r * 1.9, hy + Math.sin(a + 0.7) * r * 1.5], 8, 20, 1);
        }
        shake = 3 * k;
      }
    } else {
      // ---- and he goes. Right to left, from one edge of the page to the other
      const q = going(f - AT.go);
      const [from, to] = [S.left + S.w * 0.06 + W * 0.075, F.left + F.w * 0.06];
      const nose = mix(from, to, run(q));
      const tail = mix(from, to, run(q - 0.32));
      const night = q < 0.82;
      dark = night;
      if (night) {
        type.face = rgb.paper;
        gust(f * 1.7, 0.7, rgb.paper);
        // where he was: a blast
        const e = f - AT.go;
        if (e < 5) {
          const [bx, by] = onGlass(S.left + S.w * 0.42 + W * 0.05, S.ground + S.w * 0.2);
          for (let i = 0; i < 44; i++) {
            const k = (j) => chance(i * 5.3 + j);
            const a = ((i + k(1)) / 44) * Math.PI * 2;
            const [from, to] = [U * (0.1 + 0.32 * out(e / 5)) * (0.7 + 0.5 * k(2)), U * (0.34 + 0.62 * k(3)) * (0.5 + 0.7 * out((e + 1) / 4))];
            if (to > from) under.line([[bx + Math.cos(a) * from, by + Math.sin(a) * from], [bx + Math.cos(a) * to, by + Math.sin(a) * to]], (t) => mix(5, 20, k(4)) * (1 - t) * (1 - e / 5.5), i % 5 ? (i % 2 ? rgb.paper : GOLD) : COLD);
          }
        }
        // and the light, widest while the blade's in the name
        const wide = U * (tall ? 0.4 : 0.2) * (0.35 + 0.65 * out(e / 4)) * (1 + 0.35 * strike) * (1 - both((q - 0.62) / 0.2) * 0.8);
        beam(n, nose - W * 0.02, wide);
        type.lamp = [W * 0.77 - nose, wide * 0.68, 0];
      }
      // the point of it's just ahead of him, until he stops and it doesn't
      const point = night ? nose - W * 0.03 : mix(nose - W * 0.03, -W * 1.6, out((q - 0.82) / 0.22, 2));
      type.cut = 1;
      type.tip = type.pass[0] = point - home.x;
      type.hit = name.cap * 0.16 * (night ? 1 : Math.exp(-(q - 0.82) * 7));
      if (f < AT.split) {
        const w = U * 0.034 * (night ? 0.55 + 0.6 * q : Math.exp(-Math.max(0, q - 0.95) * 5));
        if (q < 1.45) blade(W * 1.4, point, w, night);
        else above.line([[W * 1.6, lineY(W * 1.6)], [-W * 1.6, lineY(-W * 1.6)]], () => 2.6, rgb.red);
      }

      // ---- the skid, and he's still, with his back to it. When it's done, he's gone
      const off = (f - AT.off) / 5;
      if (off < 1) {
        const w = mix(S.w, F.w, both(q));
        // from where he stood, down until the line's in his hands, and onto his feet again
        const low = mix(mix(S.ground, F.ground, both(q)), lineY(nose) - w * 0.3, both(q * 3.2) * (1 - both((q - 0.56) / 0.26)));
        const leaving = off > 0 ? off ** 1.8 : 0;
        const drag = off > 0 ? 2.2 * clamp(off * 1.5) : clamp((tail - nose) / w, 0, 2.4) * (1 - both((q - 0.72) / 0.34));
        him.over = night; // over the letters while he's going through them
        put({ left: nose - w * 0.06 - W * 0.75 * leaving, ground: low, w, foot: S.foot, smear: drag, hold: 0.34, dice: n * 2.3, z: S.z * (1 - clamp(q * 3)) });
        him.wave = night ? 0 : 0.004 + 0.034 * clamp(1.5 - q * 0.6);
        plates = night ? 12 : 1 + 11 * clamp((1.2 - q) * 2.4) + 9 * clamp(off * 3);
      }
      if (night)
        for (let i = 0; i < 5; i++) {
          const back = W * (0.14 + 0.34 * chance(n + i * 5));
          const y = (chance(n * 3 + i) - 0.5) * U * (0.34 + 0.3 * strike);
          bolt(n * 17 + i * 7, [nose + W * 0.02, lineY(nose) + y * 0.2], [nose + back, lineY(nose + back) + y], 14 - i * 1.5, U * 0.06, 2, i % 2 ? COLD : GOLD);
        }
      // the smoke comes in along the way he came, and goes after him when he leaves
      const [fx, fy] = onGlass(nose + F.w * 0.31, F.ground);
      const blown = clamp((f - AT.off) / 12);
      fog.tint = night ? rgb.paper : rgb.ink;
      fog.wake = [fx - W * 0.9 * blown ** 2, fy - U * 0.01, U, (night ? 0.42 : 0.56) * clamp(q * 5) * (1 - both((f - AT.split) / 16))];
      fog.air = [(f - AT.go) / FPS, W * 0.5 * blown ** 2, Math.max(0, f - AT.there + 3) / FPS];
      if (!night) {
        const age = (f - AT.there + 4) / FPS;
        dust.dust = [fx, fy, W * 0.3, clamp(1.2 - age * 1.9)];
        dust.age = Math.max(0, age) + 0.05;
        dust.shade = [fx + F.w * 0.12, fy - 2, F.w * 0.5, 0.5 * (1 - clamp((f - AT.off) / 2))];
      }
      shake = night ? 7 : 11 * Math.exp(-(q - 0.82) * 7);

      // ---- the panel opens out of his sword. It goes home. Click
      const gone = (f - AT.close) / (AT.split - AT.close);
      const open = f < AT.hand || gone >= 1 ? 0 : gone > 0 ? 1 - both(gone) : over((f - AT.hand) / 3.2, 0.8);
      if (open > 0.01) {
        const c2 = f - AT.click;
        const h = clamp((f - AT.slide) / (AT.click - AT.slide));
        const since = (f - AT.hand) / (AT.close - AT.hand);
        const k = box.k * open;
        const jolt = c2 >= 0 ? Math.exp(-c2 * 0.8) : 0;
        Object.assign(close, {
          on: true,
          k,
          turn: -0.1 * (1 - Math.min(1, open)) - 0.012,
          mid: [mix(sword[0], box.x, open), mix(sword[1], box.y, open)],
          seed: Math.floor(n / 2),
          burst: c2 >= 0 ? (0.42 + (tall ? 0.4 : 0.62) * jolt * clamp(c2 + 0.3)) * (1 - clamp(gone)) : 0,
          lit: c2 < 0 || c2 >= 3.4 ? 0 : c2 < 1.1 ? 3 : c2 < 2.1 ? 2 : 1,
          home: c2 >= 0,
          slide: mix(-262, 100, h ** 1.5),
          zoom: 1 + 0.05 * since + 0.05 * jolt,
          plates: 1 + 7 * (1 - Math.min(1, open)) + 9 * jolt,
        });
        shake = Math.max(shake, 10 * jolt);
        // the light off the guard: a line of gold, right across; a star, for a frame; and it thins away
        const [gx, gy] = onPage(close.mid[0] + 150 * k * close.zoom, close.mid[1] + 20 * k);
        const shine = c2 < 0 ? out((f - AT.slide) / 3) : 1 - both((c2 - 1.5) / 5.5);
        if (shine > 0.02) {
          const far = Math.min(W * 0.62, 1100 * k) * (c2 < 0 ? shine : 1);
          const w = U * 0.05 * shine;
          // fat where it comes from, and a thread all the way out
          const thin = (t) => ((t = 1 - Math.abs(t * 2 - 1)), 0.13 * Math.min(1, t * 4) + 0.87 * t ** 7);
          const across = Array.from({ length: 49 }, (_, i) => [gx + far * (i / 24 - 1), gy]);
          above.line(across, (t) => w * thin(t) + 5 * shine * Math.min(1, thin(t) * 9), rgb.ink);
          above.line(across, (t) => w * thin(t), GOLD);
          above.line(across, (t) => w * 0.46 * thin(t), rgb.paper);
        }
        if (close.lit === 3) starAt(gx, gy, 330 * k, GOLD, rgb.paper);
        else if (c2 > 1 && c2 < 6) starAt(gx, gy, U * 0.11 * (1 - both((c2 - 1) / 5)), GOLD, rgb.paper);
      }
      if (off > 0) gust(f, clamp(off) * clamp((AT.off + 12 - f) / 8) * 0.8);
    }

    him.plates = [plates, plates * 0.35];
    if (shake > 0.3) aim(cam.x + Math.sin(n * 12.9) * shake, cam.y + Math.cos(n * 7.7) * shake, cam.z, cam.turn, Math.sin(n * 5.1) * shake * 0.0007);
  }

  // ---- and onto the screen, from the back
  const drawHim = () => {
    gl.bindTexture(gl.TEXTURE_2D, still);
    load(P.him, him, PAGE);
    square();
  };
  const drawSheet = (p, values, area) => {
    load(p, { ...values, area });
    square();
  };
  const fan = (points, values) => {
    load(P.shape, values);
    const data = new Float32Array((points.length + 2) * 2);
    data.set([close.mid[0], close.mid[1]]);
    points.forEach((v, i) => data.set(v, i * 2 + 2));
    data.set(points[0], points.length * 2 + 2);
    gl.bindVertexArray(loose.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, loose.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.drawArrays(gl.TRIANGLE_FAN, 0, points.length + 2);
  };
  const drawPanel = () => {
    const { k, mid, turn, zoom } = close;
    const [C, S2] = [Math.cos(turn), Math.sin(turn)];
    const place = ([x, y]) => [mid[0] + k * (C * x - S2 * y), mid[1] + k * (S2 * x + C * y)];
    const edge = shout(PANEL, close.burst, close.seed).map(place);
    const rim = Math.min(1, k / box.k) * Math.max(tall ? 3 : 5, U * 0.0075);
    const move = (pts, x, y) => pts.map((p) => [p[0] + x, p[1] + y]);

    // the way to it: a bolt out of his sword, and into the panel's near corner
    const [bx, by] = place([PANEL[5][0] * (tall ? 0.98 : 0.86), PANEL[5][1] * (tall ? 0.7 : 0.45)]);
    const [dx, dy] = [bx - sword[0], by - sword[1]];
    const l = Math.hypot(dx, dy) || 1;
    const wide = U * (tall ? 0.09 : 0.12) * Math.min(1, k / box.k);
    // (0 across, 0 along is its point)
    const zig = [[0, 0], [0.16, 0.6], [0.44, 0.5], [0.6, 1], [-0.4, 1], [-0.06, 0.44], [-0.24, 0.54]].map(([a, b]) => [sword[0] + dx * b - (dy / l) * a * wide, sword[1] + dy * b + (dx / l) * a * wide]);
    const flash = (pts, values) => {
      const at = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]);
      const keep = close.mid;
      close.mid = at;
      fan(pts, values);
      close.mid = keep;
    };
    const bolted = [wider(zig, rim), zig];
    const plate = { kind: 0, c: rgb.ink };
    fan(move(wider(edge, rim), -rim * 2.6, -rim * 2), { kind: 2, c: GOLD });
    flash(bolted[0], plate);
    fan(wider(edge, rim), plate);
    flash(bolted[1], { kind: 0, c: rgb.red });
    fan(edge, { kind: 1, look: [...place([150, 10]), 760 * k, 420 * k], seed: close.seed, lit: close.lit });
    if (close.lit === 3) return; // (nothing but the light)

    // and in it, his hands
    const [ox, oy] = [150 * (1 - zoom), 20 * (1 - zoom)]; // leaning in on the guard
    const held = new Float32Array(sides.flatMap(([a, b, c]) => [a * zoom, b * zoom, c - a * ox - b * oy]));
    gl.bindTexture(gl.TEXTURE_2D, sheet);
    const [SW, SH] = HANDS.sheet;
    const p = load(P.hands, { mid: place([ox, oy]), k: k * zoom, turn, tone: 0.5, lit: close.lit, duo: close.lit === 2 ? rgb.red : rgb.paper, plates: [close.plates / SW, 0] });
    gl.uniform3fv(p.u('edge'), held);
    const piece = ([x, y, w, h, sx, sy], mx = 0, my = 0, flip = false) => {
      gl.uniform4f(p.u('box'), x - MIDDLE[0] + mx, MIDDLE[1] - y - h + my, w, h);
      gl.uniform4f(p.u('on'), (flip ? sx + w : sx) / SW, 1 - (sy + h) / SH, (flip ? -w : w) / SW, h / SH);
      square();
    };
    if (close.home) piece(HANDS.shut, -37, 6);
    else {
      const { slide } = close;
      const [gx0, gy0, , , gsx, gsy] = HANDS.grip;
      // more of the blade than was ever drawn: the bit there is, there and back again
      const [bl, br, bt, bb] = [911, 1000, 296, 508];
      for (let i = 1; i <= 3; i++) piece([bl, bt, br - bl, bb - bt, gsx + bl - gx0, gsy + bt - gy0], slide + (br - bl) * i, slide * 0.04, i % 2 === 1);
      piece(HANDS.grip, slide, slide * 0.04);
      piece(HANDS.sheath);
    }
  };

  let fresh = true;
  let was = -1;
  const again = () => {
    fresh = true;
    video.requestVideoFrameCallback?.(again);
  };
  video.requestVideoFrameCallback?.(again);
  const drawFace = () => {
    gl.bindTexture(gl.TEXTURE_2D, clip);
    if (video.readyState > 1 && (video.requestVideoFrameCallback ? fresh : video.currentTime !== was)) {
      fresh = false;
      was = video.currentTime;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }
    load(P.face, face);
    square();
  };

  function render(f) {
    under.n = above.n = 0;
    pose(f);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...(dark ? rgb.ink : [0, 0, 0]), dark ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (under.n) {
      load(P.ink, {});
      under.print();
    }
    const [w2, h2] = [W * 0.55, H * 0.55];
    if (dust.dust[3] > 0 || dust.shade[3] > 0) drawSheet(P.air, dust, [-w2, -h2, w2, h2]);
    if (fog.wake[3] > 0.01) {
      const [x, y, h] = fog.wake;
      const top = y + h * (0.05 + 0.24 * Math.sqrt(Math.max(0, w2 - x) / (h * 3) + fog.air[2])) * 1.45;
      drawSheet(P.fog, fog, [Math.max(-w2, x - h * 0.03), Math.max(-h2, y - h * 0.19), w2, Math.min(h2, top)]);
    }
    if (him.on && !him.over) drawHim();
    if (strip.on) {
      const tall = slit[1] + strip.trim[0] + strip.trim[2] + W * 0.55 * +SLOPE + 2;
      drawSheet(P.strip, { ...strip, gold: GOLD }, [-w2, Math.max(-h2, slit[0] - tall), w2, Math.min(h2, slit[0] + tall)]);
    }
    if (face.on) drawFace();
    if (close.on) drawPanel();
    if (f < AT.split) {
      gl.bindTexture(gl.TEXTURE_2D, outline);
      const stacked = type.deep > 0.5;
      type.first = stacked ? 0 : SLICES;
      load(P.type, type, PAGE);
      gl.bindVertexArray(grid.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, stacked ? SLICES + 1 : 1);
    }
    if (him.on && him.over) drawHim();
    if (above.n) {
      load(P.ink, {}, PAGE); // the cut's in the page, not on the glass
      above.print();
    }
    return dark;
  }

  return {
    /** Where the name's got to by the time it comes apart: a spot on the page, as it's seen then. */
    seen: { scale: near, x: (x) => W / 2 + (x - W / 2 - LEFT[0]) * near, y: (y) => H / 2 + (y - H / 2 + LEFT[1]) * near },
    /** Draws frame `f`, and says whether it's gone dark. */
    render,
    /**
     * Every part once, unseen, so nothing's left to set up while it's running; and
     * the two it's hardest to draw again, against the clock. If this machine can't
     * draw them in time, it gets a few less dots to the inch rather than a stutter.
     * Says how much of the sharpness it kept.
     */
    warm() {
      for (const f of [AT.look + 5, AT.go + 4, AT.slide + 3, AT.click + 2.5]) render(f);
      const one = new Uint8Array(4);
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); // (until it's really been drawn)
      wait();
      const cost = () =>
        Math.max(
          ...[AT.go + 5, AT.click + 2.5].map((f) => {
            const t = performance.now();
            render(f);
            wait();
            return performance.now() - t;
          })
        );
      const ms = cost();
      ease = easing(easing(ms) < 1 ? Math.min(ms, cost()) : ms); // (anything can hold it up once)
      if (ease < 1) fit();
      render(0);
      return ease;
    },
    /** Frames are coming late after all: a good few less dots. False if there's nothing left to give. */
    lighter() {
      if (ease <= LEAST) return false;
      ease = Math.max(LEAST, ease * 0.75);
      fit();
      return true;
    },
    /** That's it. (The kit's kept for another go; the screen it was on isn't.) */
    drop() {
      gl.deleteTexture(outline);
      canvas.width = canvas.height = 1;
      canvas.remove();
    },
  };
}
