import { gsap } from 'gsap';
import { prefs } from './prefs';

/**
 * Solid letters with red inside. Right under the cursor, and only there, the
 * ink of the headline splits into fine lines, the way a banknote is engraved;
 * what shows between them is red, never paper, so the words stay whole. The
 * lines flow round the cursor like something liquid. Leave them alone and they
 * flow back, thicken, and close into plain solid type. It enters the same way: thin lines first, from the
 * left, filling in until the words are there.
 *
 * It's a real (small) fluid: the cursor pushes a velocity field, kept free of
 * sources and sinks so it swirls instead of spreading, and the field carries a
 * map of where each bit of ink came from. The letters are drawn through that
 * map, so nothing is a picture being warped twice: at rest the map is zero and
 * the letters are exactly the page's own.
 *
 * At rest there's no canvas to speak of: the real text shows, nothing runs, and a moment
 * later its memory goes back (20 MB of it). The canvas takes over only while the ink is
 * moving. (Tejal likes this one. Taut strings were tried instead for a day: no.) No WebGL2 or reduced
 * motion: it's simply a headline.
 *
 * startEngrave(el) → { ready(), enter(), leave(), stop() } or null. `el` holds .eng-set (the text).
 */
const PAD_X = 70; // room round the words for the lines to swing out into, CSS px
const PAD_Y = 56;
const CELL = 5; // one cell of the velocity field, CSS px
const MAP_CELL = 2;
const JACOBI = 16;
const REACH = 40; // how close to the words the cursor starts to count
const SETTLE = 2.4; // s after the last push that everything is flat again
const ENTER = 1.3; // s

const VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const HEAD = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec2 S;`;
const FS = {
  splat: `uniform sampler2D v;uniform vec2 a,b,f;uniform float r;
void main(){vec2 x=uv*S,ab=b-a;float h=clamp(dot(x-a,ab)/max(dot(ab,ab),1e-4),0.,1.);
float d=length(x-a-ab*h);o=texture(v,uv)+vec4(f*exp(-d*d/(r*r)),0,0);}`,
  div: `uniform sampler2D v;uniform vec2 e;
void main(){o=vec4(.5*(texture(v,uv+vec2(e.x,0)).x-texture(v,uv-vec2(e.x,0)).x+texture(v,uv+vec2(0,e.y)).y-texture(v,uv-vec2(0,e.y)).y));}`,
  jacobi: `uniform sampler2D q,d;uniform vec2 e;
void main(){o=vec4((texture(q,uv+vec2(e.x,0)).x+texture(q,uv-vec2(e.x,0)).x+texture(q,uv+vec2(0,e.y)).x+texture(q,uv-vec2(0,e.y)).x-texture(d,uv).x)*.25);}`,
  project: `uniform sampler2D q,v;uniform vec2 e;
void main(){vec2 u=texture(v,uv).xy-.5*vec2(texture(q,uv+vec2(e.x,0)).x-texture(q,uv-vec2(e.x,0)).x,texture(q,uv+vec2(0,e.y)).x-texture(q,uv-vec2(0,e.y)).x);
vec2 w=smoothstep(vec2(0),vec2(.05),uv)*smoothstep(vec2(0),vec2(.05),1.-uv);o=vec4(u*w.x*w.y,0,0);}`,
  advect: `uniform sampler2D v;uniform float dt;
void main(){vec2 u=texture(v,uv).xy;o=vec4(texture(v,uv-u*dt/S).xy*exp(-3.4*dt),0,0);}`,
  // xy: how far the ink here has come; z: how far it's opened into lines
  map: `uniform sampler2D m,v;uniform vec2 cur;uniform float dt,on;
void main(){vec2 u=texture(v,uv).xy;vec4 a=texture(m,uv-u*dt/S);
vec2 d=(a.xy-u*dt)*exp(-3.4*dt);float c=length(uv*S-cur);
float near=on*exp(-c*c/3000.);
float z=a.z*exp(-3.2*dt);
z+=(max(z,near)-z)*(1.-exp(-7.*dt));o=vec4(d,z,1);}`,
  draw: `uniform sampler2D t,m;uniform vec2 cur,box;uniform float on,enter,gauge;uniform vec3 ink,red;
void main(){vec4 a=texture(m,uv);vec2 x=uv*S;float c=length(x-cur);
float s=smoothstep(.02,.8,a.z);
float k=texture(t,uv+a.xy*.32/S).a;
// the lines: an even ruling, carried by the flow and lifted over the cursor
float y=(x.y+a.y*.62+a.x*.10-on*gauge*3.4*exp(-c*c/5600.))/gauge;
float f=abs(fract(y)-.5)*2.;
float w=mix(1.25,.2,s);
// coming in: from nothing to hairlines to solid, left to right
float p=clamp(enter*1.9-(x.x-box.x)/box.y*.9,0.,1.);
w=mix(-.25,w,p*p*(3.-2.*p));
float aa=fwidth(y)*2.2;float l=smoothstep(w+aa,w-aa,f);
// the letters never lose any ink: what opens between the lines is red
float A=k*mix(l,1.,smoothstep(.55,1.,p));o=vec4(mix(red,ink,l)*A,A);}`,
};

function build(gl) {
  const make = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  gl.getExtension('KHR_parallel_shader_compile');
  const out = {};
  const made = Object.entries(FS).map(([name, fs]) => {
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, HEAD + fs));
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    return [name, p];
  });
  // (asked after only once they're all under way, so they're built side by side)
  for (const [name, p] of made) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const a = gl.getActiveUniform(p, i);
      u[a.name] = { at: gl.getUniformLocation(p, a.name), type: a.type };
    }
    out[name] = { p, u };
  }
  return out;
}

/** A CSS colour as three numbers from 0 to 1, whatever it's written in. */
function rgb(css) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = css;
  g.fillRect(0, 0, 1, 1);
  return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255);
}

export function startEngrave(el) {
  const set = el.querySelector('.eng-set');
  const canvas = document.createElement('canvas');
  canvas.className = 'eng-ink';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const P = build(gl);
  if (!P) return null;
  el.appendChild(canvas);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  let W = 0;
  let H = 0;
  let gauge = 6;
  let full = [1, 1]; // the canvas's size when there's something on it
  let asleep = 0;
  let words = null; // the letters, as a texture
  let field = null; // the fluid's textures
  let ink = [0, 0, 0];
  let red = [1, 0, 0];

  const surface = (w, h) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { x, f, w, h };
  };
  const drop = (s) => {
    gl.deleteTexture(s.x);
    gl.deleteFramebuffer(s.f);
  };

  const open = () => {
    clearTimeout(asleep);
    if (canvas.width === full[0]) return;
    [canvas.width, canvas.height] = full;
  };
  const shut = () => {
    clearTimeout(asleep);
    asleep = setTimeout(() => !live && (canvas.width = canvas.height = 1), 1500);
  };

  /** The page's own letters, drawn exactly where the page has them. */
  function setType() {
    const box = el.getBoundingClientRect();
    W = Math.ceil(box.width) + PAD_X * 2;
    H = Math.ceil(box.height) + PAD_Y * 2;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    full = [Math.round(W * dpr), Math.round(H * dpr)];
    open();
    if (!live) shut();
    Object.assign(canvas.style, { left: `${-PAD_X}px`, top: `${-PAD_Y}px`, width: `${W}px`, height: `${H}px` });

    const cs = getComputedStyle(set);
    const size = parseFloat(cs.fontSize);
    gauge = Math.max(3.4, size / 17);
    ink = rgb(getComputedStyle(el).color);
    red = rgb(cs.getPropertyValue('--red'));
    const t = document.createElement('canvas');
    t.width = canvas.width;
    t.height = canvas.height;
    const g = t.getContext('2d');
    g.scale(canvas.width / W, canvas.height / H);
    g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const up = cs.textTransform === 'uppercase';
    const rise = g.measureText('H').fontBoundingBoxAscent;
    const range = document.createRange();
    const walk = document.createTreeWalker(set, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode;
      for (let i = 0; i < n.length; i++) {
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        const r = range.getBoundingClientRect();
        if (r.width) g.fillText(up ? n.data[i].toUpperCase() : n.data[i], r.left - box.left + PAD_X, r.top - box.top + PAD_Y + rise);
      }
    }
    if (words) gl.deleteTexture(words);
    words = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, words);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    if (field) Object.values(field).forEach((s) => (Array.isArray(s) ? s.forEach(drop) : drop(s)));
    const [vw, vh] = [Math.ceil(W / CELL), Math.ceil(H / CELL)];
    const [mw, mh] = [Math.ceil(W / MAP_CELL), Math.ceil(H / MAP_CELL)];
    field = {
      v: [surface(vw, vh), surface(vw, vh)],
      q: [surface(vw, vh), surface(vw, vh)],
      m: [surface(mw, mh), surface(mw, mh)],
      d: surface(vw, vh),
    };
  }

  function pass(name, to, uniforms) {
    const { p, u } = P[name];
    gl.useProgram(p);
    let unit = 0;
    const all = { S: [W, H], ...uniforms };
    for (const k in all) {
      if (!u[k]) continue;
      const v = all[k];
      if (u[k].type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v);
        gl.uniform1i(u[k].at, unit++);
      } else if (v.length === 3) gl.uniform3f(u[k].at, ...v);
      else if (v.length === 2) gl.uniform2f(u[k].at, ...v);
      else gl.uniform1f(u[k].at, v);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null);
    gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** A pass that writes one of the paired surfaces from the other. */
  const turn = (key, name, uniforms) => {
    pass(name, field[key][1], uniforms);
    field[key].reverse();
  };

  // --- the cursor, in canvas px with y up
  const at = { x: 0, y: 0, px: 0, py: 0, on: 0, here: false };
  let live = false;
  let idle = 0;
  const entering = { t: 1 };
  let tween = null;

  const wake = () => {
    idle = 0;
    if (live) return;
    if (!field) setType();
    live = true;
    open();
    el.classList.add('is-engraving');
    gsap.ticker.add(tick);
  };
  const rest = () => {
    live = false;
    gsap.ticker.remove(tick);
    el.classList.remove('is-engraving');
    // flat again: start the next push from clean surfaces
    for (const s of [...field.v, ...field.q, ...field.m]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    shut();
  };

  function tick(time, ms) {
    const dt = Math.min(0.033, Math.max(0.004, ms / 1000));
    idle = at.here ? 0 : idle + dt;
    at.on += ((at.here ? 1 : 0) - at.on) * (1 - Math.exp(-6 * dt));
    const dx = at.x - at.px;
    const dy = at.y - at.py;
    const v = field.v;
    const e = [CELL / W, CELL / H];
    if (at.here && dx * dx + dy * dy > 0.2) {
      // a push the size of the cursor's own speed, held to something the letters can take
      const speed = Math.hypot(dx, dy) / dt;
      const f = (0.17 * Math.min(1, 1000 / speed)) / dt;
      turn('v', 'splat', { v: v[0].x, a: [at.px, at.py], b: [at.x, at.y], f: [dx * f, dy * f], r: Math.max(20, gauge * 4.4) });
    }
    at.px = at.x;
    at.py = at.y;
    pass('div', field.d, { v: field.v[0].x, e });
    for (let i = 0; i < JACOBI; i++) turn('q', 'jacobi', { q: field.q[0].x, d: field.d.x, e });
    turn('v', 'project', { q: field.q[0].x, v: field.v[0].x, e });
    turn('v', 'advect', { v: field.v[0].x, dt });
    turn('m', 'map', { m: field.m[0].x, v: field.v[0].x, cur: [at.x, at.y], on: at.on, dt });
    pass('draw', null, { t: words, m: field.m[0].x, cur: [at.x, at.y], on: at.on, enter: entering.t, gauge, box: [PAD_X, W - PAD_X * 2], ink, red });
    if (idle > SETTLE && entering.t === 1) rest();
  }

  const move = (e) => {
    if (prefs.reduced || entering.t < 1) return;
    const b = el.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    if (x < -REACH || y < -REACH || x > b.width + REACH || y > b.height + REACH) {
      at.here = false;
      return;
    }
    at.x = x + PAD_X;
    at.y = b.height + PAD_Y - y + (H ? H - PAD_Y * 2 - b.height : 0);
    if (!at.here && at.on < 0.05) {
      at.px = at.x;
      at.py = at.y;
    }
    at.here = true;
    wake();
  };
  const gone = (e) => {
    if (e.type !== 'pointerup' || e.pointerType !== 'mouse') at.here = false;
  };
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', gone);
  window.addEventListener('pointercancel', gone);
  document.documentElement.addEventListener('pointerleave', gone);

  const resized = new ResizeObserver(() => {
    if (live) {
      setType();
      wake();
    } else if (field) setType();
  });
  resized.observe(el);
  const lost = (e) => {
    e.preventDefault();
    stop();
  };
  canvas.addEventListener('webglcontextlost', lost);

  function stop() {
    tween?.kill();
    clearTimeout(asleep);
    entering.t = 1;
    live = false;
    gsap.ticker.remove(tick);
    el.classList.remove('is-engraving', 'is-waiting');
    resized.disconnect();
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', gone);
    window.removeEventListener('pointercancel', gone);
    document.documentElement.removeEventListener('pointerleave', gone);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.remove();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return {
    /** Everything set up and drawn once, unseen, so it's no work when their turn comes. */
    ready() {
      if (field) return;
      setType();
      entering.t = 0;
      tick(0, 16);
      entering.t = 1;
    },
    /** A gust takes them: the ink thins to lines from the right, and the lines stream off to the left. */
    leave() {
      tween?.kill();
      el.classList.remove('is-waiting');
      wake();
      at.on = 1;
      const wind = { x: W + 60 };
      tween = gsap
        .timeline({
          onUpdate() {
            at.here = true;
            at.x = wind.x;
            at.y = H * (0.5 + 0.22 * Math.sin(wind.x * 0.012));
          },
          onComplete() {
            at.here = false;
            at.on = 0;
            entering.t = 0;
            el.classList.add('is-waiting');
            rest();
          },
        })
        .to(wind, { x: -60, duration: 0.6, ease: 'power1.in' }, 0)
        .to(entering, { t: 0, duration: 0.6, ease: 'power1.in' }, 0.02);
    },
    /** The words come in: hairlines from the left, thickening into type. */
    enter() {
      tween?.kill();
      at.here = false;
      entering.t = 0;
      wake();
      el.classList.remove('is-waiting');
      tween = gsap.to(entering, { t: 1, duration: ENTER, ease: 'power1.inOut' });
    },
    stop,
  };
}
