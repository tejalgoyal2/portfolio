import { token } from './colours';
import { built, context, picture, program, settled } from '../gl/webgl';
import { pace } from '../life/pace';

/**
 * The opening, staged on the page itself, in one shot with no cuts. The name
 * stands on the page. He comes in from the right and skids to a stop beside it,
 * his sword on the line it's going to cut. A strip of the page opens for a look at
 * his face, one breath, and shuts to a hairline through the name. He draws back,
 * and he's gone: a white frame, and the page is night, and he's already most of the
 * way across it. That's the moment the rest is there for, and it's as it is in the
 * shot itself, drawing for drawing (docs/opening-tools has the frames):
 *
 *   go       one white frame, him and the name in ink
 *   +1       he leads. Behind him, never in front, a comet of plain white light, down
 *            to a point where he set off; the name's ink where it stands in it. He's in
 *            pieces: patches of his own colours, torn sideways by how fast he's going
 *   +3       the light tears off at the back and runs after him, and what it leaves is
 *            the cut: one line out of his sword, thick at him, a hair at the far end
 *   +5       he's skidding, and whole again a strip at a time, his sword out behind him.
 *            Lightning in his wake, on every other frame
 *   there    day. He goes on over his front foot and comes back, and his coat comes over after
 *            him. The line's red, and comes apart into dashes. Smoke
 *   flick    he whips the sword round, over his head, and its point's at the mouth of the sheath:
 *            four drawings, and an arc of light off the end of it
 *
 * It's one shot from one side, all of it: he never turns to look at anybody. Then he pushes
 * the sword home, sparks coming off it, and lightning jumps out from behind him and opens a
 * panel, the way a comic leans in on what matters: the same hands doing the same thing, up
 * close. A line of gold light runs out from the guard, it clicks, and three frames go by that
 * aren't like the rest, for him and for the panel at once (a gold star on black, everything in
 * red, everything in ink). He takes the jolt of it, and his coat drops. The panel's edge goes
 * off like a shout, it snaps back to where it came from, and only now does the name know it's
 * been cut. He leaves the way he came: in pieces.
 *
 * There's no picture and no frame anywhere: he's been cut out of all of it.
 * clip.mp4 is his face, cropped to what's ever seen of it: his colours on the top
 * half, his outline, as a mask, on the bottom. him.mp4 is all of him, the same way, one
 * drawing after another (`drawings` takes them off it), and hands.webp the sword in his
 * hands: shut, and in two halves, so it can slide. He's never one picture being moved about:
 * whatever he's doing, he's a different drawing two or three frames later. The footage has him
 * like this only before he goes, so everything after is that drawing taken apart and put
 * together again: his head, his hands, the sheath and the coat are the show's own, and the bare
 * sword, the sleeve on his sword arm and how his weight shifts are drawn to go with them, off
 * the show's own wide shot of it (docs/opening-tools/him). `tear` pulls him apart in
 * strips, with the ink lines gone. The light (LIGHT_FS) is one shape measured in pixels
 * from its own edge, so its core, its gold rim and its glow are always as sharp as the
 * screen. The rest (the dots he's printed in, the panels, the smoke, the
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
// the frame each part starts on. (`scrape` is the sound of the blade, that has its own click in it: always 4 before `click`)
export const AT = { enter: 1, still: 10.5, look: 17, shut: 32, coil: 36, go: 42, there: 51, flick: 56, hand: 60, slide: 62, scrape: 63, click: 67, close: 73.5, split: 76, off: 81, last: 95 };
// a frame with each thing there is to draw in it, for getting it all out before it's needed
const EVERY = [AT.look + 5, AT.go + 0.4, AT.go + 2.5, AT.go + 6, AT.slide + 3, AT.click + 2.5];
const FOV = 34;
const SLICES = 18; // the blocks of type are this many outlines deep
const GOLD = [1, 0.776, 0.11];
const COLD = [0.27, 0.87, 0.96]; // the blue in his lightning
const WHITE = [1, 0.995, 0.965]; // the light itself
// him.mp4 is every drawing of him, one a frame, always from the side: first with the sword in its sheath, his coat coming
// up on the wind, and then with it out: he digs his heels in, whips it round, and puts it away. HOME: which of those is
// up, and from which frame after `go`
const PROFILE = 12;
const HOME = [5, 6, 7, 8, 9, 10.2, 11.5, 13, 14, 14.8, 15.6, 16.6, 19.6, 21.2, 22.8, 25, 27, 29, 31, 33.5];
export const DRAWN = { count: PROFILE + HOME.length, w: 720, h: 584 };
const TALL = DRAWN.h / DRAWN.w;
// as shares of how wide he is, from his left, off the ground: his hands on the sword, the end of its sheath, his feet
const POSE = { hands: [0.43, 0.357], tip: [0.93, 0.485], feet: [0.37, 0.93] };
// with the sword out there has to be room for it on the sheet, over his head and in front of him: how much more of a sheet,
// and how much of it's in front. Where the point of the sword is while he holds it behind him, and the mouth of the sheath
const OUT = { sheet: 1740 / 1440, front: 300 / 1440, tip: [0.872, 0.551], mouth: [0.444, 0.382] };
// the way its point goes when he whips it round: up, over his head, and down into the sheath. And when it's at each of
// those, in frames from `flick`, to be where the drawings have it
const WHIP = [[0.875, 0.551], [0.79, 0.68], [0.65, 0.757], [0.44, 0.785], [0.225, 0.735], [0.215, 0.645], [0.32, 0.548], [0.44, 0.39]];
const WHEN = [-0.6, -0.25, 0.1, 0.5, 0.85, 1.2, 1.65, 2.6];
const SLOPE = '0.035'; // the cut climbs this much, going right (letterpress.js has the same line)
const FACE = [0, 52 / 1080, 1328 / 1920, 784 / 1080]; // the part of the shot that's in clip.mp4: left, bottom, width, height
// where each piece is in the shot (it's 1600 by 900), and on the sheet: x, y, w, h, x, y
const HANDS = { shut: [0, 0, 1600, 749, 0, 0], grip: [0, 143, 1000, 609, 0, 753], sheath: [836, 20, 762, 567, 1051, 753], sheet: [1813, 1362] };
// the panel over them, on the same shot, from its middle: six corners
const MIDDLE = [815, 420];
const corners = (points) => points.map(([x, y]) => [x - MIDDLE[0], MIDDLE[1] - y]);
const WIDE = corners([[150, 455], [318, 112], [1478, 74], [1632, 372], [1478, 706], [262, 762]]);
const NARROW = corners([[404, 470], [462, 108], [1262, 66], [1330, 392], [1258, 790], [436, 742]]); // closer in, for a phone

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const out = (t, n = 3) => 1 - (1 - clamp(t)) ** n;
const both = (t) => ((t = clamp(t)), t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Somewhere along a line through these points (0 to 1), and it's a smooth one. */
const curve = (P, t) => {
  const s = clamp(t) * (P.length - 1);
  const i = Math.min(P.length - 2, Math.floor(s));
  const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
  const k = s - i;
  return [0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * k + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * k * k + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * k ** 3));
};
/** How far along that the point of the sword is by then, 0 to 1. */
const whipped = (t) => {
  const i = WHEN.findIndex((w) => w > t);
  return i < 0 ? 1 : i ? (i - 1 + (t - WHEN[i - 1]) / (WHEN[i] - WHEN[i - 1])) / (WHEN.length - 1) : 0;
};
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

// anything flat: `by` its size, `at` where its middle is, turned by `turn`, or with its top further along than its foot
const FLAT_VS = `${VS}in vec2 position;uniform mat4 V;uniform vec3 at;uniform vec2 by;uniform float turn,lean;varying vec2 u;
void main(){u=position+.5;vec2 p=position*by;p.x+=lean*u.y*by.y;float c=cos(turn),s=sin(turn);gl_Position=V*vec4(vec2(c*p.x-s*p.y,s*p.x+c*p.y)+at.xy,at.z,1.);}`;

// him. `tear`: how far he's come apart (0 to 1), and which way this time. Each strip of him is
// drawn out as far as it likes, back from his own front edge, and it's patches of colour, no line
const HIM_FS = `${FS}${DOTS}${NOISE}${TONE}precision highp sampler2DArray;uniform sampler2DArray t;uniform vec2 size,plates,tear;uniform vec4 flat_,duo;uniform float which,clock,front;varying vec2 u;
vec4 him(vec2 p,float l){vec2 q=step(vec2(0),p)*step(p,vec2(1));vec4 s=textureLod(t,vec3(p,which),l);return vec4(s.rgb/max(s.a,.004),s.a*q.x*q.y);}
void main(){vec2 v=u;float a=1.,K=tear.x;
if(K>.01){
float r=floor(v.y*46.+4.*ns(vec2(v.y*13.,tear.y))),pull=.8*ns(vec2(v.y*10.5,tear.y*3.7))+.2*h2(vec2(r,tear.y));
v.x=front+(v.x*(1.+1.6*K)-front)/(1.+K*(.1+1.5*pull*pull));
v.x+=K*.028*(h2(vec2(r,tear.y+4.))-.5)*smoothstep(.0,.25,v.x-front);
float hole=ns(vec2(v.x*4.2+tear.y*2.,v.y*17.))+.03*(1.-K)-K*.36*smoothstep(.15,.55,v.x-front);
vec4 c=him(v,1.2+2.6*K);a=smoothstep(.40,.60,c.a)*smoothstep(-.012,.012,hole);if(a<.01)discard;
vec3 k=mix(c.rgb,him(v,1.).rgb,1.-smoothstep(.15,.6,K));
k=mix(k,k*1.18+vec3(.13,.09,.01),K);// (lit by what's behind him)
gl_FragColor=vec4(mix(k,flat_.rgb,flat_.a),a);return;}
vec4 g=texture2D(t,vec3(v,which));vec2 e=step(vec2(0),v)*step(v,vec2(1));a*=g.a*e.x*e.y;if(a<.01)discard;
vec2 o=plates/size;vec4 r=texture2D(t,vec3(v+o,which)),b=texture2D(t,vec3(v-o,which));
vec3 c=vec3(r.r/max(r.a,.004),g.g/g.a,b.b/max(b.a,.004));
c=mix(c,mix(ink,duo.rgb,step(.42,dot(c,vec3(.35,.5,.15)))),duo.a);
gl_FragColor=vec4(mix(shade(c,v*size),flat_.rgb,flat_.a),a);}`;

// one of the drawings, off the film: his colours are its top half, his outline its bottom half
const CEL_VS = `${VS}in vec2 position;varying vec2 u;void main(){u=position+.5;gl_Position=vec4(position*2.,0.,1.);}`;
const CEL_FS = `${FS}uniform sampler2D t;varying vec2 u;void main(){vec2 p=vec2(u.x,clamp(u.y,.002,.998)*.5);float a=smoothstep(.06,.94,texture2D(t,p).g);gl_FragColor=vec4(texture2D(t,p+vec2(0,.5)).rgb*a,a);}`;

// ---- the light. `wake`: his back, the far end of it, half how tall it is at him, and how much
// of a wedge it still is (1: down to a point; 0: a band, torn off at the end). `axis`: the line
// it all lies along (a point on it, and its slope), and which tear. All on the glass
const BAND = `uniform vec4 wake,axis;
float spike(float y){float a=1.-abs(2.*ns(vec2(y*.019,axis.w*5.1))-1.),b=1.-abs(2.*ns(vec2(y*.052+9.,axis.w*3.3))-1.);return a*a*a*.74+b*b*b*.36;}
float band(vec2 p){float x=p.x-wake.x,L=max(wake.y-wake.x,1.),u=clamp(x/L,0.,1.),y=p.y-axis.y-axis.z*(p.x-axis.x);
float h=max(wake.z*mix(1.+.05*(ns(vec2(p.x*.013,axis.w))-.5),pow(1.-u,.85),wake.w),1.);
float far=L*.62*(1.-wake.w),s=spike(p.y),k=(spike(p.y+1.)-s)*far;
float end=(x-L+far*(1.-s))/sqrt(1.+k*k);
vec2 r=vec2(min(wake.z*2.1,L*.8),h),q=vec2(x-r.x,y);// (its head's half an ellipse)
float a=length(q/r),head=q.x<0.?a*(a-1.)/max(length(q/(r*r)),1e-4):abs(y)-h;
return max(head,mix(end,x-L,step(.999,wake.w)));}`;
const LIGHT_FS = `${FS}${NOISE}${BAND}uniform vec3 white,gold;uniform vec4 line;uniform float kind,fade,clock;varying vec2 p;
void main(){vec4 o=vec4(0);float y=p.y-axis.y-axis.z*(p.x-axis.x);
if(kind<.5){// the light he goes in, and what's thrown out alongside it
float d=band(p);
float glow=.62*exp(-max(d,0.)/26.)+.3*exp(-max(d,0.)/95.);
o=vec4(mix(vec3(.82,.2,.03),gold,clamp(glow*1.5,0.,1.)),glow*fade);
float r=floor(y/6.),q=h2(vec2(r,floor(axis.w)+2.)),x=(p.x-wake.x)/max(wake.y-wake.x,1.);
float s=step(.80,q)*step(abs(y),wake.z*1.9)*step(q*3.-2.45,x)*step(x,q*3.-2.45+.5*fract(q*37.))*smoothstep(3.,2.,abs(y-(r+.5)*6.)*(1.+x));
o=mix(o,vec4(gold,1),s*.9*fade);
float rim=smoothstep(3.6,2.4,d),core=smoothstep(.7,-.7,d);o=mix(o,vec4(gold,1),rim);o=mix(o,vec4(white,1),core);
}else{// and the cut
float q=(p.x-line.x)/max(line.y-line.x,1.),h=line.z*pow(clamp(1.-q,0.,1.),1.25)*smoothstep(-.015,.03,q),d=abs(y)-h;
if(q>1.)d=length(vec2(p.x-line.y,y));if(q<0.)d=length(vec2(p.x-line.x,y));
float glow=(.8*exp(-max(d,0.)/5.)+.2*exp(-max(d,0.)/24.))*line.w*smoothstep(0.,14.,band(p));// (it can't light up light)
o=vec4(mix(vec3(.9,.28,.03),gold,clamp(glow*1.3,0.,1.)),glow);
float rim=smoothstep(2.2,1.2,d),core=smoothstep(.6,-.6,d);o=mix(o,vec4(gold,1),rim*line.w);o=mix(o,vec4(white,1),core*line.w);}
if(o.a<.004)discard;gl_FragColor=o;}`;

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
// `lamp`: whether he's gone by with his light; a letter in it is ink again.
// `cut`: a hair of red along the line, as far as it's got. Where the strip is open, the name's paper
const TYPE_FS = `${FS}${SLIT}${NOISE}${BAND}uniform sampler2D t;uniform vec3 paper,red,line,ink;uniform float cut,tip,lamp;varying vec2 u,at;varying vec3 c;varying float top;
void main(){float a=texture2D(t,u).a;if(a<.02)discard;vec3 k=c;
if(top>.5)k=mix(k,paper,smoothstep(-.7,.7,within()));
if(lamp>.5)k=mix(k,ink,smoothstep(1.,-1.,band((gl_FragCoord.xy/px-.5)*slit.zw)));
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
const AIR_FS = `${FS}${DOTS}${NOISE}uniform vec3 ink;uniform vec4 dust,shade;uniform float age,cell,floor_;varying vec2 p;
void main(){float k=0.;
if(dust.w>0.){vec2 d=(p-dust.xy)/dust.z;float x=d.x+.05,n=ns(vec2(x*7.-age*3.,d.y*9.))*.7+ns(d*22.)*.3;
k=exp(-pow((d.y-.02)/(.025+max(x,0.)*.2),2.))*smoothstep(-.03,.02,x)*smoothstep(age*2.6,age*1.2,x)*smoothstep(.25,.7,n)*dust.w;}
if(shade.w>0.){vec2 d=p-shade.xy;d.y-=d.x*floor_;d/=vec2(shade.z,shade.z*(.1+floor_*.24));k=max(k,(1.-smoothstep(.35,1.,length(d)))*shade.w);}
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

const INK_VS = `${VS}in vec2 position;in vec4 colour;uniform mat4 V;varying vec4 c;void main(){c=colour;gl_Position=V*vec4(position,0.,1.);}`;
const INK_FS = `${FS}varying vec4 c;void main(){gl_FragColor=c;}`;

/** Shapes in flat ink, redrawn every frame: `line` is a stroke as wide as it's told at each point. */
class Ink {
  constructor(gl, max) {
    this.gl = gl;
    this.max = max;
    this.data = new Float32Array(max * 6);
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
    this.n = 0;
  }
  point(x, y, c, a = 1) {
    if (this.n >= this.max) return;
    const i = this.n++ * 6;
    this.data[i] = x;
    this.data[i + 1] = y;
    this.data[i + 2] = c[0];
    this.data[i + 3] = c[1];
    this.data[i + 4] = c[2];
    this.data[i + 5] = a;
  }
  /** `glow`: it's that strong down the middle, and nothing at the edges. */
  line(points, width, c, glow = 0) {
    let was = null;
    const last = points.length - 1;
    const quad = (a, b, d, e, x, y) => {
      this.point(a[0], a[1], c, x);
      this.point(b[0], b[1], c, y);
      this.point(d[0], d[1], c, x);
      this.point(b[0], b[1], c, y);
      this.point(e[0], e[1], c, y);
      this.point(d[0], d[1], c, x);
    };
    points.forEach((p, i) => {
      const [x, y] = p;
      const [ax, ay] = points[Math.max(0, i - 1)];
      const [bx, by] = points[Math.min(last, i + 1)];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const w = width(i / last) / 2;
      const [nx, ny] = [(-(by - ay) / l) * w, ((bx - ax) / l) * w];
      const now = [[x + nx, y + ny], p, [x - nx, y - ny]];
      if (was && glow) {
        quad(was[0], was[1], now[0], now[1], 0, glow);
        quad(was[2], was[1], now[2], now[1], 0, glow);
      } else if (was) quad(was[0], was[2], now[0], now[2], 1, 1);
      was = now;
    });
  }
  /** Whatever's been drawn since it was last asked, on the screen. */
  print() {
    if (!this.n) return;
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 6);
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

/** How wide he's ever seen, in dots: there's no use keeping his drawings bigger than that. (And where there isn't much memory, or no graphics card, half as much of it.) */
const widest = () => {
  const most = pace.level > 1 || navigator.deviceMemory <= 4 ? 512 : 680;
  const [W, H] = [window.innerWidth, window.innerHeight];
  const w = H > W * 1.05 ? W * 0.98 : Math.min(W * 0.335, H * 0.56);
  return Math.min(most, Math.ceil((w * Math.min(1.5, window.devicePixelRatio || 1) * 1.15) / 8) * 8);
};
/** Every drawing of him, off the film and onto a shelf of its own. It's a frame at a time, so there are two of the film, and each gives half. */
async function drawings(gl, cel, quad, films) {
  const w = widest();
  const h = Math.round(w * TALL);
  const shelf = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, shelf);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 5, gl.RGBA8, w, h, DRAWN.count);
  for (const [k, v] of [['MAG_FILTER', 'LINEAR'], ['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_${k}`], gl[v]);
  const frame = picture(gl, null);
  const desk = gl.createFramebuffer();
  const put = (film, i) => {
    if (gl.isContextLost()) throw new Error('lost it');
    gl.bindTexture(gl.TEXTURE_2D, frame);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, desk);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, shelf, 0, i);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.useProgram(cel.p);
    gl.bindVertexArray(quad.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // his coat's in the middle of every one of them. If it isn't, this browser can't do it
    const seen = new Uint8Array([0, 0, 0, 1]);
    if (!i) gl.readPixels(w >> 1, Math.round(h * 0.7), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, seen);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!seen[3]) throw new Error('no drawings');
  };
  const each = Math.ceil(DRAWN.count / films.length);
  await Promise.all(
    films.map(async (film, n) => {
      for (let i = n * each; i < Math.min(DRAWN.count, (n + 1) * each); i++) {
        // (it can be looked at a moment after it's been found)
        const found = new Promise((r) => (film.onseeked = r));
        const shown = new Promise((r) => film.requestVideoFrameCallback?.(r));
        film.currentTime = (i + 0.5) / 24;
        await found;
        await Promise.race([shown, new Promise((r) => setTimeout(r, 60))]);
        put(film, i);
      }
    })
  );
  gl.deleteFramebuffer(desk);
  gl.deleteTexture(frame);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  await settled(gl);
  return shelf;
}

/**
 * Everything that doesn't depend on the page: the shaders and the pictures. Done
 * once, ahead of time, a piece at a time; `shoot` is then quick, and can be done
 * again whenever the opening's asked for again.
 */
export async function develop({ him, hands }) {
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
    light: program(gl, SHEET_VS, LIGHT_FS, ['position']),
    ink: program(gl, INK_VS, INK_FS, ['position', 'colour']),
    cel: program(gl, CEL_VS, CEL_FS, ['position']),
  };
  await built(gl, Object.values(P));
  if (!Object.values(P).every((p) => p.ok())) throw new Error('no shaders');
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
  const cels = await drawings(gl, P.cel, quad, him);
  const loose = mesh(null, 128 * 8);
  const under = new Ink(gl, 6000);
  const above = new Ink(gl, 12000);
  const scar = new Ink(gl, 400);
  const kit = { gl, P, cels, sheet, clip, quad, grid, count: order.length, loose, under, above, scar };

  // A graphics card only finishes building a shader the first time it's used, and in some
  // browsers that takes most of a second. So it's all been drawn once, tiny and unseen,
  // before there's anything on the page to hold up
  const [w, h] = [window.innerWidth, window.innerHeight];
  const nobody = { canvas: Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), x: w * 0.3, y: h * 0.45, w: w * 0.4, h: h * 0.1, cap: h * 0.08, base: h * 0.54, line: { x: w / 2, y: h / 2, slope: -0.035 } };
  const dry = shoot(kit, { video: { readyState: 0 }, name: nobody, scale: 0.05 });
  for (const f of EVERY) {
    dry.render(f);
    await settled(gl);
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

function shoot({ gl, P, cels, sheet, clip, quad, grid, count, loose, under, above, scar }, { video, name, scale = 1 }) {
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
  const all = { ...rgb, white: WHITE, gold: GOLD, cell, clock: 0, slit: [0, 0, W, H], sweep: [0, 1], px: [1, 1], wake: [0, 1, 1, 0], axis: [0, 0, 0, 0] };
  const { slit, sweep, px, wake, axis } = all;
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
    lamp: 0,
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
  /** Lightning as it's seen by night: white, and blue about it. It walks from `a` to `b`, in hops. */
  const arc = (seed, a, b, high, w, on) => {
    const pts = [];
    const steps = 34;
    const [n, at] = [1.6 + chance(seed) * 1.3, chance(seed + 1)];
    let drift = 0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ends = Math.min(1, t * 7, (1 - t) * 7);
      drift = drift * 0.72 + (chance(seed * 1.3 + i * 2.7) - 0.5) * 0.5;
      const hop = Math.abs(Math.sin(Math.PI * (t * n + at))) ** 0.8 * (0.4 + 0.6 * chance(seed + Math.floor(t * n + at)));
      pts.push([mix(a[0], b[0], t) + drift * high * 0.35, mix(a[1], b[1], t) + (hop + drift * 0.55) * high * ends]);
    }
    const thin = (t) => Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07)) ** 0.6;
    for (const j of [7, 20]) {
      const from = pts[j + Math.floor(chance(seed + j) * 4)];
      const up = (chance(seed + j * 2) - 0.35) * high * 0.9;
      const twig = [0, 1, 2, 3].map((i) => [from[0] + i * high * 0.16, from[1] + (up * i) / 3 + (chance(seed + j + i) - 0.5) * high * 0.12]);
      on.line(twig, (t) => w * 5 * (1 - t), COLD, 0.4);
      on.line(twig, (t) => w * 0.6 * (1 - t), WHITE);
    }
    on.line(pts, (t) => w * 9 * thin(t), COLD, 0.34);
    on.line(pts, (t) => w * 2.4 * thin(t), COLD, 0.95);
    on.line(pts, (t) => w * thin(t), WHITE);
  };
  /** The cut by day (behind him, in front of the name): a red line, thick where he took it, that comes apart into dashes. `k`: how far apart it's got. */
  const cutLine = (a, b, w, k) => {
    const far = b - a;
    const parts = 7;
    for (let i = 0; i < parts; i++) {
      // each piece keeps a different share of itself, and they go from the far end
      const [t0, t1] = [i / parts, (i + 1) / parts];
      const go = clamp((k - (1 - t1) * 0.5) / 0.5);
      const mid = mix(t0, t1, 0.35 + 0.3 * chance(i * 3.1));
      const l = ((t1 - t0) / 2) * (1 - go) * (k > 0.02 ? 0.96 : 1.02);
      if (l < 0.003) continue;
      const at = (t) => a + far * t;
      const pts = [mid - l, mid - l * 0.4, mid + l * 0.4, mid + l].map((t) => [at(clamp(t)), lineY(at(clamp(t)))]);
      scar.line(pts, (t) => w * (1 - mix(mid - l, mid + l, t) * 0.9) * (k > 0.02 ? Math.min(1, Math.sin(Math.PI * t) * 3 + 0.12) : 1), rgb.red);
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
  const line = H / 2 - name.base; // what the letters stand on
  const right = name.x + name.w - W / 2;
  const SQUARE = [0, 0, D, 0];
  const S = { z: D * 0.08 }; // where he waits
  const F = {}; // where he stops: clear of the T, all of him
  let RIGHT; // the page moves over so there's room for him
  let LEFT; // then goes with him, to show both, square on, and down a little, for there's something to come over the name
  if (tall) {
    S.w = W * 0.98;
    Object.assign(S, { left: -W * 0.36, ground: line - S.w * 0.86 });
    F.w = W * 0.9;
    Object.assign(F, { left: -W * 0.5, ground: line - F.w * 0.86 });
    RIGHT = [W * 0.05, -H * 0.03, D * 1.04, 0.03];
    LEFT = [0, H * 0.03, D, 0];
  } else {
    S.w = Math.min(W * 0.335, H * 0.56);
    S.left = right + W * 0.006;
    S.ground = lineY(S.left + S.w * POSE.hands[0]) - S.w * POSE.hands[1];
    F.w = S.w * 0.84;
    F.left = name.x - W / 2 - F.w * 1.0;
    F.ground = lineY(F.left + F.w * OUT.tip[0]) - F.w * OUT.tip[1];
    RIGHT = [W * 0.215, H * 0.01, D * 1.12, 0.05];
    LEFT = [(F.left - F.w * 0.1 + right) / 2, H * 0.05, D * Math.max(1, ((right - F.left + F.w * 0.1) * 1.1) / W), 0]; // (his sword arm reaches out in front of him)
  }
  const near = D / LEFT[2];
  const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  // the pass: he's nearly all the way there before you've seen him go, and the rest is skid
  const pass = (e) => (e < 0.7 ? 0 : e < 5 ? 0.86 * ((e - 0.7) / 4.3) ** 0.82 : 0.86 + 0.14 * out((e - 5) / 5.5, 2.4));

  // ---- him: one drawing at a time
  const him = { on: false, over: false, at: [0, 0, 0], by: [1, 1], size: [1, 1], tear: [0, 0], plates: [1, 0.35], tone: 0.5, turn: 0, lean: 0, which: 0, front: 0, flat_: [0, 0, 0, 0], duo: [0, 0, 0, 0] };
  /** Stand him somewhere: his left edge, the height of the ground, how wide. */
  const put = ({ left, ground: low, w, z = 0, dice = 0, tear = 0 }) => {
    const h = w * TALL;
    const wide = w * (1 + 1.6 * tear);
    him.on = true;
    him.at = [left + wide / 2, low + h * 0.496, z];
    him.by = [wide, h];
    him.size = [w, h];
    him.tear = [tear, dice];
    him.front = 0;
  };
  /** With the sword out: the same, on a bigger sheet. `e`: frames since he went. */
  const armed = (e, { left, w, ...rest }) => {
    put({ left: left - w * OUT.front, w: w * OUT.sheet, ...rest });
    him.front = OUT.front / OUT.sheet;
    HOME.forEach((from, i) => e >= from && (him.which = PROFILE + i));
  };
  /** Heavier than he looks: pressed down on his feet, by that much. */
  const press = (k) => {
    him.at[1] -= him.by[1] * 0.5 * k;
    him.by[1] *= 1 - k;
  };

  // ---- the panel: over the name, as big as there's room for, and joined to his sword
  const PANEL = tall ? NARROW : WIDE;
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
  const [sx, sy] = OUT.mouth; // (it comes out from behind him)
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
  const dust = { dust: [0, 0, 0, 0], shade: [0, 0, 0, 0], floor_: 0, age: 0 };
  const fog = { tint: rgb.ink, wake: [0, 0, 0, 0], air: [0, 0, 0] };
  let dark = false;
  let flash = false;
  const light = { on: false, fade: 1, line: [0, 1, 0, 0] };

  /** Everything, set for frame `f` (between frames too: it all moves at the screen's own rate). */
  function pose(f) {
    const n = Math.floor(f + 1e-4);
    all.clock = f / FPS;
    him.on = him.over = face.on = strip.on = close.on = dark = flash = light.on = false;
    him.lean = him.flat_[3] = him.duo[3] = dust.floor_ = 0;
    type.face = rgb.ink;
    type.cut = type.wind = type.hit = type.lamp = 0;
    slit[1] = -9; // shut
    dust.dust[3] = dust.shade[3] = strip.breath[3] = fog.wake[3] = 0;
    let shake = 0;
    let plates = 1;

    // ---- the camera: over to him, and along with him, and there it stays
    const along = both((f - AT.go - 0.7) / 7.5);
    const c = between(between(SQUARE, RIGHT, both((f + 1) / 9)), LEFT, along);
    c[2] -= D * 0.035 * both((f - AT.still) / 20) * (1 - along); // leaning in while he waits
    aim(c[0], c[1], c[2], c[3], 0);
    type.deep = name.cap * 0.4 * both(f / 9) * (1 - both((f - AT.there + 3) / 9));

    if (f < AT.go) {
      // ---- in from the right, too fast to see, and he skids to a stop
      const q = (f - AT.enter) / (AT.still - AT.enter);
      const x = (t) => Math.max(W * 0.8, S.w * 0.9) * (1 - over(t, 0.55)) - S.w * 0.02 * Math.sin(Math.PI * clamp(t));
      if (q > 0) {
        const torn = 1 - both((q - 0.3) / 0.62); // (too fast for the eye to have all of him)
        // waiting: he sinks into it, a breath at a time; then he gathers himself, and draws back
        const breath = Math.sin(((f - AT.still) / 20) * Math.PI) * (f > AT.still ? 1 : 0);
        const coil = both((f - AT.coil) / 6);
        put({ left: S.left + x(q) + W * 0.075 * coil, ground: S.ground - U * 0.004 * breath, w: S.w * (1 + 0.015 * breath + 0.01 * coil), z: S.z + D * 0.24 * (1 - out(q)), dice: n * 1.7 + 0.4, tear: torn > 0.03 ? torn : 0 });
        press(0.05 * coil);
        // the wind he came in on gets under his coat, and lifts it, a drawing at a time
        him.which = f < 8 ? [1, 0, 2][n % 3] : Math.floor(clamp((f - 5) / 3.05, 0, PROFILE - 1));
        // he comes in head first, rocks back on his heels, and draws himself back before he goes
        him.lean = -0.15 * (1 - both(q * 1.1)) + 0.05 * Math.sin(Math.PI * clamp((f - 8.5) / 8)) + 0.05 * coil;
        plates = 1 + 10 * (1 - clamp(q)) + 3 * coil;
        const [fx, fy] = onGlass(S.left + x(q) + S.w * POSE.feet[0], S.ground, S.z);
        dust.shade = [fx + S.w * 0.28, fy - 2, S.w * 0.56, 0.5 * clamp(q * 2 - 1)];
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
        const [cx, cy] = onGlass(S.left + S.w * POSE.hands[0] + back, S.ground + S.w * POSE.hands[1], S.z);
        rush(n, cx, cy, U * mix(0.95, 0.5, out(k)), 0.5 + 0.4 * k);
        for (let i = 0; i < 2; i++) {
          const a = chance(n * 5 + i) * Math.PI * 2;
          const [hx, hy] = [S.left + S.w * 0.4 + back, S.ground + S.w * 0.36];
          const r = S.w * 0.17;
          bolt(n * 7 + i * 3, [hx + Math.cos(a) * r * 0.4, hy + Math.sin(a) * r * 0.4], [hx + Math.cos(a + 0.7) * r * 1.9, hy + Math.sin(a + 0.7) * r * 1.5], 8, 20, 1);
        }
        shake = 3 * k;
      }
    } else {
      // ---- and he's gone. Right to left, from one side of the name to the other
      const e = f - AT.go;
      const q = pass(e);
      const nose = mix(S.left + W * 0.075, F.left, q);
      const w = mix(S.w, F.w, q);
      const night = f < AT.there;
      flash = e < 0.9;
      dark = night && !flash;
      // up off the ground until his sword's on the line (on a wide screen it always is), and onto his feet again
      const [bx, by] = POSE.hands.map((v, i) => mix(v, POSE.tip[i], q));
      const swing = lineY(nose + w * bx) - w * by;
      const low = mix(mix(S.ground, F.ground, q), swing, clamp(e / 1.5) * (1 - both((e - 5) / 4)));
      const off = f - AT.off;
      const torn = flash ? 0.5 : e < 5 ? 1 : 0.8 * (1 - clamp((e - 5) / 3.4)) ** 1.3;
      const dice = Math.floor(e) * 1.37 + 2; // (a new drawing for every frame of film)
      const c2 = f - AT.click;
      const lit = c2 < 0 || c2 >= 3.4 ? 0 : c2 < 1.1 ? 3 : c2 < 2.1 ? 2 : 1;
      const jolt = c2 >= 0 ? Math.exp(-c2 * 0.8) : 0;
      const held = f - AT.there;
      him.over = true;
      if (night) {
        // his coat's straight out behind him, and comes up as he digs his heels in
        const him_ = { left: nose, ground: low, w, dice, tear: torn > 0.03 ? torn : 0, z: S.z * (1 - clamp(e / 3)) };
        him.which = flash ? 0 : [0, 2, 0, 1, 0][Math.floor(e)];
        if (e < 5) put(him_);
        else armed(e, him_);
        him.lean = -0.2 * clamp(e / 1.2) * (1 - both((e - 4.5) / 3));
      } else if (off < 1.3) {
        // day, and he's still on his way: over his front foot, and back, and his coat comes over after him. For a moment
        // that's all that's moving. Then round comes the sword, faster than you can follow, and he pushes it home
        armed(e, { left: nose, ground: F.ground, w: F.w });
        press(0.02 * jolt + 0.1 * both(off / 1.3));
        plates = 1 + 5 * Math.exp(-held * 0.7) + 7 * jolt;
        if (lit === 3) him.flat_ = [...rgb.ink, 1];
        else if (lit) him.duo = [...(lit === 2 ? rgb.red : rgb.paper), 1];
      } else if (off < 4) {
        // gone, the way he goes everywhere: in pieces, and nothing left of him but the lightning
        const k = off - 1.3;
        him.which = [0, 2, 1][Math.floor(k)];
        put({ left: F.left - W * 0.5 * (k / 2.7) ** 1.4, ground: F.ground, w: F.w, dice, tear: 1 });
        him.lean = -0.2;
        plates = 6;
      }
      if (off > 1.3 && off < 4.8)
        for (let i = 0; i < 2; i++) {
          const y = F.ground + F.w * (0.1 + 0.3 * i);
          bolt(Math.floor(off) * 23 + i * 7, [F.left + F.w * (0.75 - 0.2 * i), y], [F.left - W * 0.2, y + F.w * 0.06], 6, U * 0.05, 2, i ? GOLD : COLD);
        }
      const hands = nose + w * POSE.hands[0];

      if (flash) {
        him.flat_ = [...rgb.ink, 1];
        const [cx, cy] = onGlass(hands, lineY(hands));
        rush(n, cx, cy, U * 0.55, 1);
      } else if (night) {
        type.face = rgb.paper;
        gust(f * 1.7, 0.55, rgb.paper);
        // the line all of it lies along, as it's seen
        const [x0, y0] = onGlass(-W, lineY(-W));
        const [x1, y1] = onGlass(W, lineY(W));
        axis[1] = y0;
        axis[0] = x0;
        axis[2] = (y1 - y0) / (x1 - x0);
        axis[3] = dice;
        // the comet: down to a point where he set off, for as long as he's going flat out; then torn off, and after him
        const [back] = onGlass(nose + w * 0.1, 0);
        const [start] = onGlass(S.left + S.w * 0.9, 0);
        const shut = clamp((e - 3.4) / 4.4);
        light.on = true;
        light.fade = 1 - both((e - 7.4) / 1.6);
        wake[0] = back;
        wake[1] = Math.max(back + w * 0.7, mix(start + W * 0.1, back + w * 0.9, both(shut)));
        wake[2] = U * (tall ? 0.2 : 0.205) * out((e + 0.4) / 2) * (1 - 0.86 * shut ** 1.4);
        wake[3] = e < 3 ? 1 : 0;
        type.lamp = shut < 1 ? 1 : 0;
        // and the cut: out of his sword, back through the name and past it
        const [hx] = onGlass(nose + w * (bx + 0.02), 0);
        const [end] = onGlass(right + W * 0.13 + W * 0.1 * out(e / 6), 0);
        light.line = [hx, Math.max(hx + 1, end), U * 0.0105 * (1 - 0.45 * clamp((e - 4) / 5)), 1];
        // lightning in his wake: there one frame, gone the next
        if (e > 4 && Math.floor(e) % 2 === 1)
          for (let i = 0; i < 2; i++) {
            const a = nose + w * (0.5 + 0.35 * i);
            const y = i ? F.ground + w * 0.02 : lineY(a) - w * 0.2;
            arc(dice * 7 + i * 31, onGlass(a, y), onGlass(a + W * (0.2 + 0.16 * chance(dice + i)), y + w * 0.05 * i), U * (i ? 0.13 : 0.09), 3.6 - i * 0.7, under);
          }
      }
      type.cut = flash ? 0 : 1;
      type.tip = type.pass[0] = night ? hands - home.x : -1e4;
      type.hit = name.cap * 0.1 * (night && !flash ? 1 : 0);
      if (!night && f < AT.split) {
        const since = f - AT.there;
        cutLine(F.left + F.w * OUT.tip[0], right + W * 0.23, U * 0.0125 * Math.exp(-since * 0.05), clamp((since - 0.8) / 10));
        if (since < 6 && [1, 0, 1, 1, 0, 1][Math.floor(since)]) {
          const a = F.left + F.w * 0.92;
          bolt(Math.floor(since) * 19 + 5, [a, F.ground + F.w * 0.16], [a + W * (0.16 + 0.05 * since), F.ground + F.w * 0.05], 6.5, U * 0.045, 2, COLD);
        }
      }

      // and what the point of it leaves in the air: it's drawn as fast as it goes, and lets go from the far end
      const whip = f - AT.flick;
      if (whip > WHEN[0] && whip < 6) {
        const [tail, tip] = [whipped(whip * 0.62 - 0.95), whipped(whip)];
        const pts = Array.from({ length: 49 }, (_, i) => {
          const [x, y] = curve(WHIP, mix(tail, tip, i / 48));
          return [F.left + F.w * x, F.ground + F.w * y];
        });
        const w = F.w * 0.085 * clamp((tip - tail) * 2.4) * (1 - both((whip - 2) / 4));
        const thin = (t) => Math.sin(Math.PI * t ** 1.5) ** 1.2;
        if (tip - tail > 0.02)
          for (const [k, more, c] of [[1, 5 * clamp(w / 7), rgb.ink], [1, 0, GOLD], [0.5, 0, rgb.paper]]) above.line(pts, (t) => w * k * thin(t) + more * Math.min(1, thin(t) * 6), c);
      }
      // sparks off the mouth of the sheath, as it goes in
      if (f > AT.slide && f < AT.click + 1)
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * (0.55 + 0.85 * chance(n * 3.7 + i * 11));
          const [near_, far] = [0.02 + 0.03 * chance(n + i * 5), 0.06 + 0.1 * chance(n * 1.3 + i * 7)];
          const [mx, my] = [F.left + F.w * OUT.mouth[0], F.ground + F.w * OUT.mouth[1]];
          const spark = [near_, far].map((r) => [mx + Math.cos(a) * F.w * r, my + Math.sin(a) * F.w * r]);
          for (const [w, c] of [[5.5, rgb.ink], [3, GOLD]]) above.line(spark, (t) => w * (1 - t) + 0.4, c);
        }
      // (a glint on the point of it, while he's still)
      if (held > 1.2 && held < 4.6) starAt(F.left + F.w * OUT.tip[0], F.ground + F.w * OUT.tip[1], U * 0.055 * Math.sin((Math.PI * (held - 1.2)) / 3.4), GOLD, rgb.paper);

      // the smoke comes in along the way he came, and goes after him when he leaves
      const [fx, fy] = onGlass(nose + F.w * 0.6, F.ground);
      const blown = clamp((f - AT.off) / 12);
      fog.tint = night ? rgb.paper : rgb.ink;
      fog.wake = [fx - W * 0.9 * blown ** 2, fy - U * 0.01, U, (night ? 0.3 : 0.56) * clamp((e - 3) / 4) * (1 - both((f - AT.split) / 16))];
      fog.air = [(f - AT.go) / FPS, W * 0.5 * blown ** 2, Math.max(0, f - AT.there + 3) / FPS];
      if (!night) {
        const age = (f - AT.there + 4) / FPS;
        dust.dust = [fx + F.w * 0.3 * near, fy, W * 0.3, clamp(1.2 - age * 1.9)]; // (off his back foot)
        dust.age = Math.max(0, age) + 0.05;
        dust.shade = [fx + F.w * 0.03 * near, fy - 2, F.w * 0.56 * near, 0.55 * (1 - clamp((f - AT.off) / 2))];
      }
      shake = flash ? 0 : 15 * Math.exp(-(e - 0.9) * 0.34);

      // ---- the panel opens out of his sword. It goes home. Click
      const gone = (f - AT.close) / (AT.split - AT.close);
      const open = f < AT.hand || gone >= 1 ? 0 : gone > 0 ? 1 - both(gone) : over((f - AT.hand) / 3.2, 0.8);
      if (open > 0.01) {
        const h = clamp((f - AT.slide) / (AT.click - AT.slide));
        const since = (f - AT.hand) / (AT.close - AT.hand);
        const k = box.k * open;
        Object.assign(close, {
          on: true,
          k,
          turn: -0.1 * (1 - Math.min(1, open)) - 0.012,
          mid: [mix(sword[0], box.x, open), mix(sword[1], box.y, open)],
          seed: Math.floor(n / 2),
          burst: c2 >= 0 ? (0.42 + (tall ? 0.4 : 0.62) * jolt * clamp(c2 + 0.3)) * (1 - clamp(gone)) : 0,
          lit,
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
      // and at his own hand, a spark of the same light
      if (c2 >= 0 && c2 < 5) starAt(F.left + F.w * OUT.mouth[0], F.ground + F.w * OUT.mouth[1], U * (lit === 3 ? 0.15 : 0.085 * (1 - both((c2 - 1) / 4))), GOLD, rgb.paper);
      if (off > 0) gust(f, clamp(off / 5) * clamp((AT.off + 12 - f) / 8) * 0.8);
    }

    him.plates = [plates, plates * 0.35];
    if (shake > 0.3) aim(cam.x + Math.sin(n * 12.9) * shake, cam.y + Math.cos(n * 7.7) * shake, cam.z, cam.turn, Math.sin(n * 5.1) * shake * 0.0007);
  }

  // ---- and onto the screen, from the back
  const drawHim = () => {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, cels);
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
    under.n = above.n = scar.n = 0;
    pose(f);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...(dark ? rgb.ink : flash ? WHITE : [0, 0, 0]), dark || flash ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (under.n) {
      load(P.ink, {});
      under.print();
    }
    const [w2, h2] = [W * 0.55, H * 0.55];
    if (light.on) drawSheet(P.light, { ...light, kind: 0 }, [-w2, -h2, w2, h2]);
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
    if (light.on) {
      // (only as much of the screen as the line and its glow take up)
      const [a, b] = [-w2, w2].map((x) => axis[1] + axis[2] * (x - axis[0]));
      drawSheet(P.light, { ...light, kind: 1 }, [Math.max(-w2, light.line[0] - 60), Math.min(a, b) - 60, Math.min(w2, light.line[1] + 60), Math.max(a, b) + 60]);
    }
    if (scar.n) {
      load(P.ink, {}, PAGE);
      scar.print();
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
     * Resolves to how much of the sharpness it kept. The page gets a turn after every one of
     * them: without a graphics card they add up to more than a second.
     */
    async warm() {
      const one = new Uint8Array(4);
      const draw = async (f) => {
        await settled(gl);
        if (gl.isContextLost()) throw new Error('lost it');
        const t = performance.now();
        render(f);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); // (until it's really been drawn)
        return performance.now() - t;
      };
      // (setting up takes as long however small it's drawn, and drawing doesn't)
      ease = 0.2;
      fit();
      for (const f of EVERY) {
        render(f);
        await settled(gl);
      }
      // no graphics card, and it's known: there's nothing to find out
      ease = pace.level > 1 ? LEAST : scale;
      fit();
      await settled(gl);
      if (ease > LEAST) {
        const cost = async () => Math.max(await draw(AT.go + 2.5), await draw(AT.click + 2.5));
        const ms = await cost();
        ease = easing(easing(ms) < 1 ? Math.min(ms, await cost()) : ms); // (anything can hold it up once)
        if (ease < 1) fit();
      }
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
