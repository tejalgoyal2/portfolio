import { gsap } from 'gsap';
import { prefs } from './prefs';

/**
 * Solid letters with red inside. Right under the cursor, and only there, the
 * ink of the headline splits into fine lines, the way a banknote is engraved;
 * what shows between them is red, never paper, so the words stay whole.
 *
 * The lines are strings, not water: they part round the cursor, and as soon as it's
 * gone by they spring back, go a hair past, and are solid type again, all in about a
 * third of a second. (They used to flow. It was too much: Tejal, 2026-12-25.) The
 * headline enters the same way: thin lines first, from the left, filling in until the
 * words are there.
 *
 * Every string is a row of points on springs, a little tied to the ones beside it, so a
 * pluck runs along it a short way and dies. How far each is out, how fast it's going and
 * how far the ink there has opened are one small texture, worked out from itself a few
 * times a frame; the letters are drawn through it. At rest it's all zero and the letters
 * are exactly the page's own.
 *
 * At rest there's no canvas at all: the real text shows, nothing runs, and what the
 * canvas held is given back. No WebGL2 or reduced motion: it's simply a headline.
 *
 * startEngrave(el) → { ready(), enter(), leave(), stop() } or null. `el` holds .eng-set (the text).
 *
 * To make it tighter or looser: STIFF (how quickly they come back), LOOSE (0 rings for
 * ever, 1 never goes past) and PART (how far they open, in lines).
 */
const PAD_X = 30; // room round the words for the lines to swing out into, CSS px
const PAD_Y = 30;
const CELL = [6, 3]; // one point of a string, CSS px: along it, and across
const REACH = 40; // how close to the words the cursor starts to count
const STIFF = 34; // rad/s
const LOOSE = 0.42;
const PART = 0.8;
const TIE = 260; // px/s: how fast a pluck runs along a string
const STEPS = 3; // to a frame
const SETTLE = 0.9; // s after the cursor's gone that everything is flat again
const ENTER = 1.2; // s

const VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const HEAD = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec2 S;`;
const FS = {
  // x: how far this bit of string is out, y: how fast it's going, z: how far it's opened
  string: `uniform sampler2D m;uniform vec2 cur,was,e;uniform float dt,on,part,drag;
void main(){vec4 a=texture(m,uv);vec2 x=uv*S;
// the way the cursor came, so a quick one plucks every string on it
vec2 ab=cur-was;float h=clamp(dot(x-was,ab)/max(dot(ab,ab),1e-4),0.,1.);vec2 c=x-was-ab*h;
float near=on*exp(-dot(c,c)/900.);
float aim=part*near*clamp(c.y/7.,-1.,1.);
float bend=texture(m,uv+vec2(e.x,0)).x+texture(m,uv-vec2(e.x,0)).x-2.*a.x;
float f=${(STIFF * STIFF).toFixed(1)}*(aim-a.x)+${((TIE * TIE) / (CELL[0] * CELL[0])).toFixed(1)}*bend;
float v=(a.y+f*dt+drag*near*dt)*exp(-${(2 * LOOSE * STIFF).toFixed(1)}*dt);
float want=min(1.,near*1.5);
o=vec4(a.x+v*dt,v,a.z+(want-a.z)*(1.-exp(-(want>a.z?26.:8.5)*dt)),1);}`,
  draw: `uniform sampler2D t,m;uniform vec2 box;uniform float enter,gauge;uniform vec3 ink,red;
void main(){vec4 a=texture(m,uv);vec2 x=uv*S;
float s=smoothstep(.04,.75,a.z);
// the letters give a little with the strings they're cut from
float k=texture(t,uv-vec2(0,a.x*.22/S.y)).r;
float y=(x.y-a.x)/gauge;
float f=abs(fract(y)-.5)*2.;
float w=mix(1.25,.36,s);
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
  let dpr = 1;
  let words = null; // the letters, as a texture: how much ink, nothing else
  let field = null; // the strings: now, and a moment ago
  let ink = [0, 0, 0];
  let red = [1, 0, 0];

  const surface = (w, h) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    soft();
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { x, f, w, h };
  };
  const soft = () => {
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  const drop = (s) => {
    gl.deleteTexture(s.x);
    gl.deleteFramebuffer(s.f);
  };
  // the canvas is only as big as the headline while there's something on it
  const open = () => {
    if (canvas.width > 1) return;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  };
  const shut = () => {
    canvas.width = canvas.height = 1;
  };

  /** The page's own letters, drawn exactly where the page has them. */
  function setType() {
    const box = el.getBoundingClientRect();
    W = Math.ceil(box.width) + PAD_X * 2;
    H = Math.ceil(box.height) + PAD_Y * 2;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(W * dpr), Math.round(H * dpr)];
    if (canvas.width > 1) shut();
    if (live) open();
    Object.assign(canvas.style, { left: `${-PAD_X}px`, top: `${-PAD_Y}px`, width: `${W}px`, height: `${H}px` });

    const cs = getComputedStyle(set);
    const size = parseFloat(cs.fontSize);
    gauge = Math.max(3.4, size / 17);
    ink = rgb(getComputedStyle(el).color);
    red = rgb(cs.getPropertyValue('--red'));
    const t = document.createElement('canvas');
    t.width = w;
    t.height = h;
    const g = t.getContext('2d', { willReadFrequently: true });
    g.scale(w / W, h / H);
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
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, w, h);
    soft();
    // a strip at a time: all at once, the browser puts by 16 MB to carry it and keeps it
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (let y = 0; y < h; y += 64) {
      const rows = Math.min(64, h - y);
      const from = g.getImageData(0, y, w, rows).data;
      const strip = new Uint8Array(w * rows);
      for (let r = 0; r < rows; r++) for (let x = 0, a = r * w * 4 + 3, b = (rows - 1 - r) * w; x < w; x++, a += 4) strip[b + x] = from[a];
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, h - y - rows, w, rows, gl.RED, gl.UNSIGNED_BYTE, strip);
    }
    t.width = t.height = 0;

    field?.forEach(drop);
    const [fw, fh] = [Math.ceil(W / CELL[0]), Math.ceil(H / CELL[1])];
    field = [surface(fw, fh), surface(fw, fh)];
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

  // --- the cursor, in canvas px with y up
  const at = { x: 0, y: 0, px: 0, py: 0, on: 0, here: false };
  let live = false;
  let idle = 0;
  let empty = 0; // the timer that gives the canvas's memory back
  const entering = { t: 1 };
  let tween = null;

  const wake = () => {
    idle = 0;
    if (live) return;
    clearTimeout(empty);
    if (!field) setType();
    open();
    live = true;
    el.classList.add('is-engraving');
    gsap.ticker.add(tick);
  };
  const rest = () => {
    live = false;
    gsap.ticker.remove(tick);
    el.classList.remove('is-engraving');
    // flat again: start the next pluck from clean strings
    for (const s of field) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    empty = setTimeout(shut, 1500);
  };

  function tick(time, ms) {
    const dt = Math.min(0.033, Math.max(0.004, ms / 1000));
    idle = at.here ? 0 : idle + dt;
    at.on += ((at.here ? 1 : 0) - at.on) * (1 - Math.exp(-(at.here ? 22 : 16) * dt));
    // up and down it carries them along a little; sideways it only goes by
    const drag = Math.max(-9000, Math.min(9000, ((at.y - at.py) / dt) * 5));
    const e = [CELL[0] / W, CELL[1] / H];
    for (let i = 0; i < STEPS; i++) {
      const [a, b] = [i / STEPS, (i + 1) / STEPS];
      const on = (k) => [at.px + (at.x - at.px) * k, at.py + (at.y - at.py) * k];
      pass('string', field[1], { m: field[0].x, was: on(a), cur: on(b), on: at.on, e, dt: dt / STEPS, part: PART * gauge, drag });
      field.reverse();
    }
    at.px = at.x;
    at.py = at.y;
    pass('draw', null, { t: words, m: field[0].x, enter: entering.t, gauge, box: [PAD_X, W - PAD_X * 2], ink, red });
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
    entering.t = 1;
    live = false;
    clearTimeout(empty);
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
      open();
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
