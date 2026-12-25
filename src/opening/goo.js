/**
 * The shaders for letterpress.js: ink thick enough to have a will of its own.
 *
 * Every piece (the letters as they were, the letters as they'll be, the strands
 * between) writes how far each pixel is from its edge, as exp(-distance), and
 * the pieces simply add up. Taking the logarithm of the sum gives one skin over
 * all of them: anything that comes near anything else joins it, with a neck.
 *
 * All distances are in CSS px at the size the name has at home.
 */

// when things happen to a half, in seconds. `hang` to `last` is when it feels the pull
// (by its place in the line, then by chance); the rest counts from there
export const T = {
  hang: 0.26,
  place: 0.24,
  dice: 0.12,
  shoot: [0, 0.3], // the strands reach for home
  drain: [0.2, 0.68], // the letter empties into them
  fill: [0.27, 0.86], // and comes up again at the other end
  leave: [0.5, 0.92], // the strands let go of where it was
  zip: [0.78, 1.0], // the two halves close over the cut
  set: [1.0, 1.16], // the skin tightens, down to the letter itself
};
export const LAST = T.hang + T.place + T.dice + 0.04 + T.set[1] + 0.1;
export const RHO = 0.047; // how readily things join, in cap heights

const f = (v) => v.toFixed(4);
const COMMON = `#version 300 es
precision highp float;
#define PI 3.14159265
float go(float x){x=clamp(x,0.,1.);return 1.-pow(1.-x,3.);}
float in2(float x){x=clamp(x,0.,1.);return x*x;}
float both(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
float span(float t,float a,float b){return clamp((t-a)/(b-a),0.,1.);}
// lands a little past the mark and settles back
float land(float x){x=clamp(x,0.,1.);float y=x-1.;return 1.+2.3*y*y*y+1.3*y*y;}
float feels(float place,float dice,float side){return ${f(T.hang)}+place*${f(T.place)}+dice*${f(T.dice)}+(side>0.?.04:0.);}
`;
const FRAME = `uniform vec2 S,mid;uniform vec3 cut,from;uniform float t,cap;
vec4 at2(vec2 o){return vec4(o.x/S.x*2.-1.,1.-o.y/S.y*2.,0,1);}
float cutAt(float x){return cut.x+cut.y*(x-cut.z);}
// a half, sliding open along the cut
vec2 opened(vec4 who,float lag){float e=go((t-who.y*.1-lag*.1)/.36);return who.x*cap*vec2(.1+.08*who.z,.17+.09*who.w)*e;}
`;

/** The letters as set: exactly the page's own. */
export const GLYPH_VS = `${COMMON}${FRAME}
in vec2 p;in vec4 cell,tex,who;uniform float ride,home;out vec2 uv,at;out float w;
void main(){at=cell.xy+p*cell.zw;uv=tex.xy+p*tex.zw;
vec2 o=mix(from.xy+(at-mid)*from.z,at,ride);
w=home>.5?both(span(t-feels(who.y,1.,1.),${f(T.set[0] - 0.05)},${f(T.set[0] + 0.01)})):1.-span(t,.015,.05);
gl_Position=w<=0.?vec4(2,2,2,1):at2(o);}`;
export const GLYPH_FS = `#version 300 es
precision highp float;in vec2 uv,at;in float w;out vec4 o;uniform sampler2D s;uniform vec3 cut,ink,red;uniform float crack;
void main(){float a=texture(s,uv).a*w;float y=abs(at.y-cut.x-cut.y*(at.x-cut.z));
o=vec4(mix(ink,red,crack*smoothstep(1.7,.6,y))*a,a);}`;

/** Half a letter, from the map of distances to its edge. `home`: which end of the journey this is. */
export const BODY_VS = `${COMMON}${FRAME}
in vec2 p;in vec4 cell,tex,who,root;uniform float home,stay;
out vec2 uv,at;out float since,much;flat out vec4 roots,me;
void main(){
at=cell.xy+p*cell.zw;uv=tex.xy+p*tex.zw;roots=root;me=who;
since=t-feels(who.y,who.z,who.x);
vec2 c=vec2(cell.x+cell.z*.5,cutAt(cell.x+cell.z*.5));
vec2 way=mid-from.xy+(c-mid)*(1.-from.z);vec2 to=way/max(length(way),1.);
vec2 r=at-c;float ahead=clamp(dot(r,to)/cap,-1.,1.);float lag=clamp(abs(r.y)/cap,0.,1.);
vec2 o;much=1.;
if(home>.5){
  // it comes up from below, runs a little past, and shivers
  float w=since-${f(T.fill[0])};
  float in_=land(w/.52+ahead*.12);
  o=at-to*cap*.34*(1.-in_)*(1.-stay);
  float k=max(0.,since-${f(T.zip[1] - 0.1)});
  o.y+=who.x*sin(k*42.-lag*3.)*exp(-k*11.)*cap*.05*lag*step(.0001,k);
  o+=opened(who,lag)*stay*(1.-both(span(since,.35,${f(T.zip[1])})));
}else{
  // the near side goes on ahead, the rest is dragged out after it
  float w=span(since,${f(T.shoot[1] * 0.4)},${f(T.drain[1] + 0.1)});
  o=from.xy+(at-mid)*from.z+opened(who,lag)*from.z;
  o+=way*in2(w)*(.18+.22*ahead);
  o+=to*sin(since*46.+who.z*20.)*cap*.012*smoothstep(-.12,.0,since)*smoothstep(.3,.1,since);
}
// nothing there yet, or nothing left
bool gone=home>.5?(stay<.5&&since<${f(T.fill[0] - 0.02)})||t-feels(who.y,1.,1.)>${f(T.set[1] + 0.08)}:stay>.5||since>${f(T.drain[1] + 0.12)};
gl_Position=gone?vec4(2,2,2,1):at2(o);}`;
export const BODY_FS = `${COMMON}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
in vec2 uv,at;in float since,much;flat in vec4 roots,me;out vec4 o;
uniform sampler2D s;uniform vec3 cut,from;uniform float t,cap,rho,home,stay,deep;
// where threads hang across the cut, and how far
float threads(float x,float n){float a=x/cap;
return max(pow(.5+.5*sin(a*12.5+n*5.),9.),.62*pow(.5+.5*sin(a*19.+n*11.),12.));}
void main(){
float line=cut.x+cut.y*(at.x-cut.z);
// the surface is never quite still
float wet=home>.5?smoothstep(${f(T.set[0] + 0.06)},${f(T.zip[0] + 0.05)},t-feels(me.y,1.,1.)):smoothstep(.0,.14,t);
vec2 q=at/cap;vec2 w=vec2(sin(q.y*8.+t*7.+me.z*9.)+.4*sin(q.y*15.-t*9.),sin(q.x*7.-t*6.+me.w*9.)+.4*sin(q.x*13.+t*8.));
vec2 size=vec2(textureSize(s,0));
float d=texture(s,uv+w*wet*cap*.011/size).r;
float cutd=me.x*(line-at.y); // <0 on its own side
float scale=home>.5?1.:from.z;
float da=distance(at,roots.xy),db=distance(at,roots.zw);float dr=min(da,db)/cap;
float hot=0.;
if(home>.5){
  float up=mix(both((since-${f(T.fill[0])}-dr*.34)/${f((T.fill[1] - T.fill[0]) * 0.56)}),1.,stay);
  float gap=cap*.2*(1.-both(span(since-.05*sin(at.x/cap*4.),${f(T.zip[0])},${f(T.zip[1])})));
  gap=mix(gap,gap*smoothstep(0.,.1,t),stay);
  float reach=both(span(since,${f(T.zip[0] - 0.24)},${f(T.zip[0] + 0.06)}));
  cutd+=gap*(1.-1.25*reach*threads(at.x,me.y*9.))-(1.-gap/(cap*.2))*rho*.5;
  d+=deep*(1.-up)*1.15-cap*.02*wet*up; // brimming, then
  d+=cap*.09*both(span(t-feels(me.y,1.,1.),${f(T.set[0] + 0.01)},${f(T.set[1] + 0.06)})); // under the letter itself
}else{
  // threads stretch between the halves until they can't
  float hold=1.-both(span(t-me.y*.1,.2,.44));
  cutd-=cap*.34*go((t-me.y*.1)/.34)*threads(at.x,me.y*9.)*hold;
  hot=smoothstep(cap*.075,0.,-cutd)*(1.-both(span(t-me.y*.1,.0,.2)));
  float gone=both((since-${f(T.drain[0])}-(.62-min(dr,.62))*.34)/${f((T.drain[1] - T.drain[0]) * 0.62)});
  d+=deep*1.25*gone-cap*.016*wet*(1.-gone);
}
d=smax(d,cutd*.86,cap*.09*wet+.001)*scale;
float v=exp(-max(d/rho,-4.));
if(v<.004)discard;
o=vec4(v,v*hot,v*wet,1.);}`;

/** A strand: from a spot in the letter as it was to the same spot at home. Round at both ends. */
export const STRAND_VS = `${COMMON}${FRAME}
in vec2 p;in vec4 root,who,look;uniform float rho; // look: thickness, bow, head start, whether it's only a drop
out vec2 a;out float r;
vec2 A,B,n;float L,age;
vec2 along(float s){
  float taut=both(span(age,.1,.42));
  float swing=(1.-taut*.8)*sin(s*6.5+who.z*30.-age*13.)*.05+taut*.008*sin(s*13.-age*16.+who.w*9.);
  return mix(A,B,s)+n*L*(look.y*sin(PI*s)*(1.-.35*taut)+swing*sin(PI*s));}
void main(){
age=t-feels(who.y,who.z,who.x)-look.z;
A=from.xy+(root.xy-mid)*from.z+opened(who,0.)*from.z;B=root.xy;
vec2 d=B-A;L=length(d);n=vec2(-d.y,d.x)/max(L,1.);
float head=min(1.,go(span(age,${f(T.shoot[0])},${f(T.shoot[1])}))*1.02);
float tail=in2(span(age,${f(T.leave[0])},${f(T.leave[1])}));
if(look.w>.5){head=both(span(age,.04,.56));tail=max(0.,head-.05*sin(PI*head));}
// the piece of it there is, and room round that for the ends
float full=look.x*cap*3.4;float room=(full+rho*5.)/max(L,1.);
float at_=mix(tail-room,head+room,p.y);float s=clamp(at_,tail,head);
// full while the letter pours through it, in lumps; wide where it takes hold; to a point where it's reaching
float pour=both(span(age,${f(T.shoot[1] - 0.12)},${f(T.drain[0] + 0.24)}))*(1.-both(span(age,${f(T.drain[1])},${f(T.leave[1])}))*.7);
float lump=pow(.5+.5*sin(s*7.-age*13.+who.w*20.),2.);
r=look.x*cap;
if(look.w<.5){
r*=mix(.4,.62+.56*lump,pour)*(1.-.45*sin(PI*s)*(1.-pour*.5));
r*=1.+1.6*exp(-s*L/(cap*.24))*smoothstep(.0,.25,age)+1.3*exp(-(1.-s)*L/(cap*.26))*smoothstep(.2,.36,age);
r*=mix(1.,smoothstep(0.,.3,head-s)*.9+.1,1.-smoothstep(.9,1.,head));
r*=mix(1.,smoothstep(0.,.34,s-tail)*.88+.12,smoothstep(0.,.12,tail));
}
float e=.012;vec2 c=along(s);vec2 g=along(s+e)-along(s-e);vec2 fwd=g/max(length(g),.001);vec2 side=vec2(-fwd.y,fwd.x);
a=vec2((p.x*2.-1.)*(r+rho*5.),(at_-s)*L);
gl_Position=(L<cap*.2||age<0.||head<=0.||tail>.985)?vec4(2,2,2,1):at2(c+side*a.x+fwd*a.y);}`;
export const STRAND_FS = `#version 300 es
precision highp float;in vec2 a;in float r;out vec4 o;uniform float rho;
void main(){float v=exp(-max((length(a)-r)/rho,-4.));if(v<.004)discard;o=vec4(v,0,v,1);}`;

export const FULL_VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
/** The one skin over all of it: where there's ink (r), how red (g), how wet (b). */
export const COVER_FS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D s;uniform float rho;
void main(){vec4 v=texture(s,uv);float d=-rho*log(v.r+1e-5);float a=smoothstep(.9,-.9,d);
o=vec4(a,a*vec2(v.g,v.b)/max(v.r,1e-4),a);}`;
export const BLUR_FS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec2 d;
void main(){vec4 c=texture(s,uv)*.1964;
c+=(texture(s,uv+d*1.41)+texture(s,uv-d*1.41))*.2969;
c+=(texture(s,uv+d*3.29)+texture(s,uv-d*3.29))*.0945;
c+=(texture(s,uv+d*5.18)+texture(s,uv-d*5.18))*.0104;o=c;}`;
/**
 * Surface tension (`s`: the cover, a little blurred, cut off again at half) and
 * the light on it (`b`: blurred a lot, so it has shoulders), put in the way a comic
 * inks something wet: a few hard lights along the top, and red underneath.
 */
export const SKIN_FS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D s,b;uniform vec2 S;uniform float cap,t;uniform vec3 ink,red,paper;
void main(){vec4 v=texture(s,uv);float e=clamp(fwidth(v.r),.02,.4)*.8;float a=smoothstep(.5-e,.5+e,v.r);
if(a<=0.){o=vec4(0);return;}
vec2 h=vec2(cap*.03)/S;
vec2 g=vec2(texture(b,uv+vec2(h.x,0)).r-texture(b,uv-vec2(h.x,0)).r,texture(b,uv+vec2(0,h.y)).r-texture(b,uv-vec2(0,h.y)).r);
float steep=length(g);vec2 n=-g/max(steep,1e-4);vec4 l=texture(b,uv);float wet=clamp(l.b/max(l.r,.01),0.,1.);
float hi=l.r;float w=clamp(fwidth(hi),.004,.08);
float up=smoothstep(.62,.96,dot(n,normalize(vec2(-.5,.86))));
float down=smoothstep(.7,.97,dot(n,normalize(vec2(.45,-.89))));
vec2 x=uv*S/cap;float along=.5+.5*sin(x.x*8.+x.y*5.+t*2.);
float shine=smoothstep(-w,w,.075*up*mix(.35,1.,along)-abs(hi-.8));
float under=smoothstep(-w,w,.05*down-abs(hi-.72));
shine*=step(.001,up)*wet;under*=step(.001,down)*wet;
float hot=smoothstep(.35,.6,v.g/max(v.r,.01));
o=vec4(mix(mix(ink,red,max(hot,under)),paper,shine)*a,a);}`;
