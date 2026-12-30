/**
 * The shaders for letterpress.js: how twenty halves of letters go home.
 *
 * Nothing moves by itself. The whole name is in one current: where a spot is and
 * when it gets there depend only on where it lies along the line, smoothly, so
 * neighbours move together, each letter is drawn out a little as it goes, and
 * the two rows swing apart, round and back together like two ribbons in water.
 *
 * Each half is drawn twice. Once as distances to its own edge, added up the way
 * drops are (see `v` in HALF_FS): halves that come close put out a neck and join,
 * and as they do the letter takes on ink and lets it go again, the same way it
 * does under the cursor (Nameplate.jsx). And once as it is, sharp, on top.
 *
 * All distances are in CSS px at the size the name has at home.
 */

// seconds. A spot sets off after `hang`, plus its share of `row` (T first, L last)
export const T = { hang: 0.2, row: 0.28, late: 0.06, fly: 0.84, settle: 0.46 };
export const LAST = T.hang + T.row + T.late + T.fly + T.settle;
export const RHO = 0.03; // how readily halves join, in cap heights

const f = (v) => v.toFixed(4);
const COMMON = `#version 300 es
precision highp float;
#define PI 3.14159265
float go(float x){x=clamp(x,0.,1.);return 1.-pow(1.-x,3.);}
float soft(float x){x=clamp(x,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
`;
const FRAME = `uniform vec2 S,mid,row;uniform vec3 cut,from;uniform float t,cap;
vec4 on(vec2 o){return vec4(o.x/S.x*2.-1.,1.-o.y/S.y*2.,0,1);}
float cutAt(float x){return cut.x+cut.y*(x-cut.z);}
`;

/** The letters whole, exactly the page's own, `ride` of the way home. */
export const WHOLE_VS = `${COMMON}${FRAME}
in vec2 p;in vec4 cell,tex,who;uniform float ride;out vec2 uv,at;
void main(){at=cell.xy+p*cell.zw;uv=tex.xy+p*tex.zw;gl_Position=on(mix(from.xy+(at-mid)*from.z,at,ride));}`;
export const WHOLE_FS = `#version 300 es
precision highp float;in vec2 uv,at;out vec4 o;uniform sampler2D s;uniform vec3 cut,ink,red;uniform float crack;
void main(){float a=texture(s,uv).a,y=abs(at.y-cut.x-cut.y*(at.x-cut.z));
o=vec4(mix(ink,red,crack*smoothstep(1.7,.6,y))*a,a);}`;

/** Half a letter, in the current. */
export const HALF_VS = `${COMMON}${FRAME}
in vec2 p;in vec4 cell,tex,who;uniform float stay; // who: which side of the cut; its place in the line
out vec2 uv,at;out float w,past;flat out float side;
void main(){
at=cell.xy+p*cell.zw;uv=tex.xy+p*tex.zw;side=who.x;
float X=(at.x-row.x)/row.y; // along the name, 0 to 1
float off=(at.y-cutAt(at.x))/cap; // and off the cut
// the row nearer home goes first, the cut edge ahead of the rest of it
float when=${f(T.hang)}+X*${f(T.row)}+(side>0.?${f(T.late)}:0.)+min(abs(off),.6)*.07;
w=(t-when)/${f(T.fly)};past=t-when-${f(T.fly)};
float u=mix(soft(w),1.,stay);
float k=mix(from.z,1.,u);
// open along the cut: a lap of water, T to L
float e=go((t-X*.12-abs(off)*.05)/.42)*(1.-soft((w-.42)/.56));
vec2 d=side*vec2(.1,.2+.035*sin(X*7.+t*5.))*e;
// the current: long and slow for the row, short and small for the shape of the letter
float init=sin(PI*clamp(w,0.,1.));float env=max(init,.3*e);
d+=env*vec2(.2*sin(X*5.2+t*2.6+side*.9),.24*sin(X*7.4-t*4.4+side*1.1));
d+=env*vec2(.075*sin(off*5.+X*11.+t*5.),.06*sin(at.x/cap*2.4-t*5.+side*.8));
// it gets there, and the water settles
float tail=smoothstep(.72,1.,w)*exp(-max(past,0.)*7.);
d.y+=tail*.055*sin(X*9.-max(past,-.2)*17.);
vec2 a=from.xy+(at-mid)*from.z,way=at-a;
vec2 o=mix(a,at,u);
// the two rows go round each other, not straight
vec2 side_=vec2(-way.y,way.x);float far=min(length(mid-from.xy)+1.,cap*1.7);side_/=max(length(side_),1.);
o+=side_*far*(1.-stay)*sin(PI*soft(w*.96))*(side*.15+.07*sin(X*3.6+.5));
gl_Position=on(o+d*cap*k);}`;
/** Its distances: what adds up to one skin. */
export const HALF_FS = `${COMMON}
in vec2 uv,at;in float w,past;flat in float side;out vec4 o;uniform sampler2D s;uniform vec3 cut;uniform float t,cap,rho;
void main(){
float d=texture(s,uv).r;
float c=side*(cut.x+cut.y*(at.x-cut.z)-at.y); // <0 on its own side of the cut
float near=smoothstep(.66,.98,w);
c-=cap*.055*near; // reaching across, as they meet
float h=max(cap*.05-abs(d-c),0.)/(cap*.05);d=max(d,c)+h*h*cap*.0125;
// the ink it takes on: a little on the way, more as it closes, and then it draws in under the letter
float full=sin(PI*clamp((past+.16)/.5,0.,1.));
d-=cap*(.006*smoothstep(0.,.12,t)+.019*full*full);
d+=cap*.05*smoothstep(${f(T.settle * 0.62)},${f(T.settle * 0.95)},past);
float v=exp(-max(d/rho,-4.));if(v<.004)discard;
o=vec4(v,0,0,1);}`;
/** And itself. */
export const EDGE_FS = `${COMMON}
in vec2 uv,at;in float w,past;flat in float side;out vec4 o;uniform sampler2D s;uniform vec3 cut,ink,red;uniform float cap,t;
void main(){
float c=side*(cut.x+cut.y*(at.x-cut.z)-at.y);float e=max(fwidth(c),.001)*.7;
float shut=step(.0,past); // closed: no seam
float a=texture(s,uv).a*mix(smoothstep(e,-e,c),step(c,.0)+step(.0,c)*step(c,1.5),shut);
if(a<.003)discard;
// the cut shows red until the ink's closed over it
float hot=smoothstep(cap*.034,cap*.02,-c)*(1.-smoothstep(.5,.85,w));
o=vec4(mix(ink,red,hot)*a,a);}`;

export const FULL_VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
export const SKIN_FS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D s;uniform float rho;uniform vec3 ink;
void main(){float d=-rho*log(texture(s,uv).r+1e-5);float e=clamp(fwidth(d),.05,1.6)*.75;float a=smoothstep(e,-e,d);o=vec4(ink*a,a);}`;
