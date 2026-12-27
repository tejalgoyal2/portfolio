import { built, context, program } from './webgl';
import { linear } from './maths';
import { pace } from '../life/pace';

/**
 * A small renderer for solid, matte things: the cube (cube-view.js) and the car
 * (car-stage.js). It does the one thing a 3D library was doing here, and nothing
 * else: a mesh, a couple of lamps under a big soft sky, plastic and a bit of metal,
 * one draw call each. The light is worked out the way three.js does it, so nothing
 * changed colour when it left, and 600 kB of script went with it.
 *
 *   readModel(url)        a model from scripts/models/bake.mjs
 *   createSolid(canvas, { model, vs, fs, lights, attribs })
 *     .begin(uniforms) / .draw(part, copies) / .end() / .size(w, h) / .clear()
 *
 * The smoothing of its edges (four samples to a pixel) is done here, in a buffer of our own,
 * rather than asked of the browser: the browser's comes with a depth buffer four times as big
 * as this needs. `size(1, 1)` gives all of it back while there's nothing to see.
 */
const SAMPLES = 4;
const FEWER = 2; // (where four's too many: see src/life/pace.js)

export async function readModel(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`no ${url}`);
  const b = await r.arrayBuffer();
  const long = new DataView(b).getUint32(0, true);
  const about = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long)));
  let at = 4 + long;
  const take = (Kind, n) => {
    const a = new Kind(b, at, n);
    at += a.byteLength;
    return a;
  };
  return { ...about, xyz: take(Int16Array, about.n * 4), dir: take(Int8Array, about.n * 4), tri: take(Uint16Array, about.i) };
}

/** What the light does. `N` and `V` point out of the surface and at whoever's looking; colours are linear until `ink`. */
export const LIGHT = `
uniform vec3 sky,ground,lampAt[2],lamp[2];
float two(float x){return x*x;}
vec3 lit(vec3 base,float metal,float rough,vec3 glow,vec3 N,vec3 V){
  vec3 d=max(abs(dFdx(N)),abs(dFdy(N)));
  float r=min(1.,max(rough,.0525)+max(max(d.x,d.y),d.z)),a2=two(r*r),nv=clamp(dot(N,V),0.,1.);
  vec3 f0=mix(vec3(.04),base,metal),flat_=base*(1.-metal);
  vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  float k=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 fab=vec2(-1.04,1.04)*k+q.zw;
  float ess=fab.x+fab.y;vec3 more=1.+f0*(1./ess-1.);
  float one=.04*fab.x+fab.y;one+=one*.0857143/(1.-(1.-ess)*.0857143)*(1.-ess);
  vec3 sum=glow+mix(ground,sky,.5*N.y+.5)*.3183099*flat_*(1.-one);
  for(int i=0;i<2;i++){
    float nl=clamp(dot(N,lampAt[i]),0.,1.);if(nl<=0.)continue;
    vec3 H=normalize(lampAt[i]+V);float nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(V,H),0.,1.);
    float s=exp2((-5.55473*vh-6.98316)*vh);
    float D=.3183099*a2/two(nh*nh*(a2-1.)+1.);
    float G=.5/max(nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl),1e-6);
    sum+=lamp[i]*nl*((f0*(1.-s)+s)*D*G*more+flat_*.3183099*(1.-(.04*(1.-s)+s)));
  }
  return sum;
}
vec4 ink(vec3 c){c=clamp(c,0.,1.);return vec4(mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308)))),1.);}
`;

export function createSolid(canvas, { model, vs, fs, lights, setUp }) {
  const gl = context({ antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' }, canvas);
  if (!gl) return null;
  const light = {
    sky: linear(lights.sky[0]).map((v) => v * lights.sky[1]),
    ground: linear(lights.ground).map((v) => v * lights.sky[1]),
    lampAt: lights.lamps.flatMap(([, , at]) => at.map((v) => v / Math.hypot(...at))),
    lamp: lights.lamps.flatMap(([c, k]) => linear(c).map((v) => v * k)),
  };
  while (light.lamp.length < 6) (light.lamp.push(0, 0, 0), light.lampAt.push(0, 0, 1));
  let p = null;
  let ready = null;

  // where it's drawn before it's shown: colour and depth, SAMPLES of each to a pixel
  let smooth = null;
  const buffers = () => {
    const [w, h] = [canvas.width, canvas.height];
    const n = Math.min(pace.level >= 2 ? FEWER : SAMPLES, gl.getParameter(gl.MAX_SAMPLES));
    if (smooth?.w === w && smooth.h === h && smooth.n === n) return;
    smooth ||= { f: gl.createFramebuffer(), colour: gl.createRenderbuffer(), depth: gl.createRenderbuffer() };
    Object.assign(smooth, { w, h, n });
    gl.bindFramebuffer(gl.FRAMEBUFFER, smooth.f);
    for (const [b, kind, at] of [[smooth.colour, gl.RGBA8, gl.COLOR_ATTACHMENT0], [smooth.depth, gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT]]) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, kind, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b);
    }
  };

  const make = () => {
    smooth = null;
    p = program(gl, `#version 300 es\nprecision highp float;\n${vs}`, `#version 300 es\nprecision highp float;precision highp int;\n${LIGHT}${fs}`, ['xyz', 'dir', 'own', 'own1', 'own2', 'own3']);
    const buffer = (kind, data) => {
      const b = gl.createBuffer();
      gl.bindBuffer(kind, b);
      gl.bufferData(kind, data, gl.STATIC_DRAW);
      return b;
    };
    gl.bindVertexArray(gl.createVertexArray());
    buffer(gl.ARRAY_BUFFER, model.xyz);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.SHORT, false, 8, 0);
    buffer(gl.ARRAY_BUFFER, model.dir);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0);
    buffer(gl.ELEMENT_ARRAY_BUFFER, model.tri);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    ready = built(gl, [p]).then(() => {
      if (gl.isContextLost()) return;
      if (!p.ok()) throw new Error(`no solid: ${gl.getProgramInfoLog(p.p)}`);
      gl.useProgram(p.p);
      for (const [k, v] of Object.entries(light)) gl.uniform3fv(p.u(k), v);
      gl.uniform1f(p.u('scale'), model.scale / 32767);
      setUp?.(gl, p);
      made = true;
    });
    return ready;
  };
  let made = false;
  // a browser can take the graphics card away (a sleep, a crash, too many tabs) and give it back
  const lost = (e) => {
    e.preventDefault();
    made = false;
  };
  let onBack = null;
  const back = () => make().then(() => onBack?.()).catch(() => {});
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  make();

  const set = (values) => {
    for (const k in values) {
      const at = p.u(k);
      if (at === null) continue;
      const v = values[k];
      if (typeof v === 'number') gl.uniform1f(at, v);
      else if (v.length === 3) gl.uniform3fv(at, v);
      else if (v.length === 4) gl.uniform4fv(at, v);
      else if (v.length === 9) gl.uniformMatrix3fv(at, true, v); // (a row at a time)
    }
  };
  return {
    gl,
    ready,
    /** False while there's nothing to draw with. */
    alive: () => made && !gl.isContextLost(),
    whenBack: (fn) => (onBack = fn),
    size(w, h) {
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      if (made && smooth) buffers(); // (the old ones go now, not when it's next drawn)
    },
    clear() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    begin(values) {
      buffers();
      gl.bindFramebuffer(gl.FRAMEBUFFER, smooth.f);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      set(values);
    },
    /** All of it's drawn: onto the page with it. */
    end() {
      const { w, h, f } = smooth;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    },
    set,
    draw({ from, count }, copies = 0) {
      if (copies) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from * 2, copies);
      else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from * 2);
    },
    drop() {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', back);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
