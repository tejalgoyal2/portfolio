import { gsap } from 'gsap';
import { Kern, POSES, between, walking } from './kern';

/**
 * The cut. Kern walks up to the name, stops, and for a moment nothing moves.
 * Then he's on the other side of it. The name still stands. He puts the ruler
 * away, and on the click the ten letters come apart along one line into twenty
 * halves, drift like something poured, run back into each other, and close.
 *
 * Two canvases over the page, both gone when it's over. On one, the letters:
 * each half is a small mesh, so the part by the cut moves first and the rest
 * follows, and halves that come near each other join the way drops do (their
 * shapes are blurred together and cut off at a level). On the other, Kern.
 *
 * performCut({ letters, host, onStrike, onDone, onEnd }) → { skip(), stop() }, or null
 * if it can't run. onDone: the name's whole again. onEnd: and he's left.
 * `headroom` is what the top of the window has over it, in px (the menu).
 * `letters` are the page's own letter elements: they're hidden while their
 * copies move, and back in the same place, the same shape, when it ends.
 */
const HOLD = { ready: 0.24, coil: 0.3, still: 0.32, hang: 0.34, swing: 0.13, sheathe: 0.32 };
const FLASH = 0.066; // s: the one printed-in-reverse frame as he goes through
const SPLIT = 1.62; // s, from the click to the name being whole again
const NX = 10;
const NY = 9;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  both: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
};
const chance = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

const VS_LETTER = `#version 300 es
precision highp float;
in vec2 p; // 0..1 across the half; y runs from the cut (0) outwards (1)
in vec4 cell; // the letter's box on screen: x, y, w, h
in vec4 tex; // and in the atlas
in vec4 who; // which side (-1 top, 1 bottom), its place in the line, two dice
uniform vec2 S;uniform vec3 cut;uniform float t,cap,dur;
out vec2 uv;out vec2 at;out float far,open;
float go(float x){return x<=0.?0.:x>=1.?1.:1.-pow(1.-x,3.);}
float both(float x){x=clamp(x,0.,1.);return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)/2.;}
void main(){
  float x=cell.x+p.x*cell.z;
  float line=cut.x+cut.y*(x-cut.z);
  float edge=who.x<0.?cell.y:cell.y+cell.w;
  float y=mix(line,edge,p.y);
  at=vec2(x,y);
  uv=tex.xy+vec2(p.x,(y-cell.y)/cell.w)*tex.zw;
  far=abs(y-line);
  float q=clamp(far/cap,0.,1.);
  // the cut edge goes first and comes home first; what's further off trails it
  float s=t-who.y*.13-q*.13*dur;
  float e=go(s/(.30*dur))*(1.-both((s-.34*dur)/(.46*dur)));
  open=clamp(e,0.,1.);
  vec2 d=vec2(who.x*cap*(.15+.10*who.z),who.x*cap*(.27+.13*who.w))*e;
  d.x+=sin(q*3.2+t*4.6+who.y*7.)*cap*.075*e;
  d.y+=sin(p.x*3.4+t*4.4+who.y*13.)*cap*.075*e;
  // a slow lean about its own middle
  vec2 mid=vec2(cell.x+cell.z*.5,mix(line,edge,.5));
  float a=who.x*(who.w-.45)*.26*e;
  vec2 r=vec2(x,y)-mid;r=vec2(r.x*cos(a)-r.y*sin(a),r.x*sin(a)+r.y*cos(a));
  // closing, it lands with a small ring to it
  float ring=t-dur*.86;d.y+=ring>0.?who.x*sin(ring*34.)*exp(-ring*13.)*cap*.016:0.;
  vec2 o=mid+r+d;
  gl_Position=vec4(o.x/S.x*2.-1.,1.-o.y/S.y*2.,0,1);
}`;
// r: ink; g: how much of it is red
const FS_LETTER = `#version 300 es
precision highp float;in vec2 uv;in vec2 at;in float far,open;out vec4 o;
uniform sampler2D atlas;uniform float gauge,crack;
void main(){float a=texture(atlas,uv).a;
float y=at.y/gauge;float f=abs(fract(y)-.5)*2.;float w=mix(1.25,.5,smoothstep(.05,.8,open));
float l=smoothstep(w+.12,w-.12,f);
float hot=(1.-l)*smoothstep(gauge*9.,gauge*2.,far);
hot=max(hot,open*smoothstep(gauge*1.1,gauge*.2,far));
hot=max(hot,crack*smoothstep(1.7,.6,far));
o=vec4(a,a*hot,0,a);}`;
const VS_FULL = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const FS_BLUR = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec2 d;
void main(){vec4 c=texture(s,uv)*.1964;
c+=(texture(s,uv+d*1.41)+texture(s,uv-d*1.41))*.2969;
c+=(texture(s,uv+d*3.29)+texture(s,uv-d*3.29))*.0945;
c+=(texture(s,uv+d*5.18)+texture(s,uv-d*5.18))*.0104;o=c;}`;
const FS_INK = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D s,b;uniform float goo;uniform vec3 ink,red;
void main(){vec4 a=texture(s,uv),c=texture(b,uv);
float m=mix(a.r,c.r,.86);float e=max(fwidth(m),.02);
float drop=smoothstep(.44-e,.44+e,m);
float k=mix(a.r,max(a.r,drop),goo); // (the hairlines are too fine to blur, so they stay as cut)
float hot=mix(c.g/max(c.r,.02),a.g/max(a.r,.02),smoothstep(.3,.8,a.r));
o=vec4(mix(ink,red,clamp(hot,0.,1.))*k,k);}`;

function program(gl, vs, fs, attribs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(p, sh);
  }
  attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  return { p, u: (n) => gl.getUniformLocation(p, n) };
}

/** A colour from the page's own tokens, as [r, g, b] from 0 to 1. */
function token(name) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name);
  g.fillRect(0, 0, 1, 1);
  return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255);
}
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;

/** The letters, as a drawing that can come apart. */
function letterpress(letters, colours) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const A = program(gl, VS_LETTER, FS_LETTER, ['p', 'cell', 'tex', 'who']);
  const B = program(gl, VS_FULL, FS_BLUR, ['p']);
  const C = program(gl, VS_FULL, FS_INK, ['p']);
  if (!A || !B || !C) return null;

  const cs = getComputedStyle(letters[0]);
  const size = parseFloat(cs.fontSize);
  const boxes = letters.map((l) => l.getBoundingClientRect());
  // set at 200px and scaled, so the face picks its display cut whatever size the name is
  const k = size / 200;
  const probe = document.createElement('canvas').getContext('2d');
  const font = `860 200px ${cs.fontFamily}`;
  probe.font = font;
  const m = probe.measureText('H');
  const rise = m.fontBoundingBoxAscent * k;
  const drop = m.fontBoundingBoxDescent * k;
  const cap = m.actualBoundingBoxAscent * k;
  const base = boxes[0].top + (boxes[0].height - rise - drop) / 2 + rise;
  const left = Math.min(...boxes.map((b) => b.left));
  const right = Math.max(...boxes.map((b) => b.right));
  const room = cap * 1.5;
  const W = window.innerWidth;
  const top = Math.floor(base - cap - room);
  const H = Math.ceil(cap + room * 2);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  Object.assign(canvas.style, { position: 'absolute', left: '0', top: `${top}px`, width: `${W}px`, height: `${H}px` });

  // each letter by itself on one sheet, so neighbours that overlap don't share ink
  const pad = Math.ceil(cap * 0.14);
  const cells = boxes.map((b) => ({ x: b.left - pad, y: base - top - cap - pad, w: b.width + pad * 2, h: cap + pad * 2 + cap * 0.3 }));
  const sheet = document.createElement('canvas');
  sheet.width = Math.ceil(cells.reduce((s, c) => s + c.w + 4, 0) * dpr);
  sheet.height = Math.ceil(cells[0].h * dpr);
  const g = sheet.getContext('2d');
  let sx = 0;
  letters.forEach((l, i) => {
    const c = cells[i];
    g.setTransform(dpr * k, 0, 0, dpr * k, (sx + pad) * dpr, (cap + pad) * dpr);
    g.font = font;
    g.fillText(l.textContent, 0, 0);
    c.u = (sx * dpr) / sheet.width;
    c.uw = (c.w * dpr) / sheet.width;
    sx += c.w + 4;
  });
  const texture = (w, h, source) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return x;
  };
  const surface = (w, h) => {
    const x = texture(w, h);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
    return { x, f, w, h };
  };
  const atlas = texture(0, 0, sheet);
  const sharp = surface(canvas.width, canvas.height);
  const half = [canvas.width >> 1, canvas.height >> 1];
  const soft = [surface(...half), surface(...half)];

  // twenty halves, one grid each
  const grid = [];
  for (let y = 0; y < NY; y++)
    for (let x = 0; x < NX; x++) {
      const q = (i, j) => [(x + i) / NX, (y + j) / NY];
      grid.push(...q(0, 0), ...q(1, 0), ...q(0, 1), ...q(1, 0), ...q(1, 1), ...q(0, 1));
    }
  const each = [];
  cells.forEach((c, i) => {
    for (const side of [-1, 1]) each.push(c.x, c.y, c.w, c.h, c.u, 0, c.uw, 1, side, i / (cells.length - 1), chance(i * 2 + side), chance(i * 3 + side + 40));
  });
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffer = (data) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  };
  buffer(grid);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  buffer(each);
  for (let i = 1; i <= 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  const flat = gl.createVertexArray();
  gl.bindVertexArray(flat);
  buffer([-1, -1, 3, -1, -1, 3]);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const slope = -0.035;
  const line = { y: base - cap * 0.47, slope, x: (left + right) / 2 };
  const bind = (t, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };
  const full = (to) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null);
    gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    canvas,
    cap,
    base,
    left,
    right,
    line,
    /** `t` seconds since they came apart (below 0: whole, with the cut in them if `crack`). */
    draw(t, crack, reversed) {
      gl.bindVertexArray(vao);
      gl.useProgram(A.p);
      bind(atlas, 0);
      gl.uniform2f(A.u('S'), W, H);
      gl.uniform3f(A.u('cut'), line.y - top, line.slope, line.x);
      gl.uniform1f(A.u('t'), Math.max(0, t));
      gl.uniform1f(A.u('dur'), SPLIT);
      gl.uniform1f(A.u('cap'), cap);
      gl.uniform1f(A.u('gauge'), Math.max(3.2, cap / 17));
      gl.uniform1f(A.u('crack'), crack * clamp((SPLIT * 0.98 - t) / 0.3)); // it heals
      gl.bindFramebuffer(gl.FRAMEBUFFER, sharp.f);
      gl.viewport(0, 0, sharp.w, sharp.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, grid.length / 2, cells.length * 2);
      gl.disable(gl.BLEND);

      gl.bindVertexArray(flat);
      const goo = t <= 0 ? 0 : clamp(t / 0.12) * clamp((SPLIT * 1.02 - t) / 0.2);
      if (goo > 0) {
        gl.useProgram(B.p);
        const r = (cap * 0.03) / 2.2; // how far apart two halves can be and still reach
        for (let i = 0; i < 2; i++) {
          bind(i ? soft[0].x : sharp.x, 0);
          gl.uniform2f(B.u('d'), i ? 0 : r / W, i ? r / H : 0);
          full(soft[i]);
        }
      }
      gl.useProgram(C.p);
      bind(sharp.x, 0);
      bind(goo > 0 ? soft[1].x : sharp.x, 1);
      gl.uniform1i(C.u('b'), 1);
      gl.uniform1f(C.u('goo'), goo);
      gl.uniform3f(C.u('ink'), ...(reversed ? colours.paper : colours.ink));
      gl.uniform3f(C.u('red'), ...colours.red);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      full(null);
    },
    drop() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export function performCut({ letters, host, headroom = 0, onStrike, onDone, onEnd }) {
  const raw = { ink: token('--ink'), paper: token('--paper'), red: token('--red'), deep: token('--red-deep') };
  const type = letterpress(letters, raw);
  if (!type) return null;
  const ink = css(raw.ink);
  const paper = css(raw.paper);
  const day = { ink, paper, red: css(raw.red), deep: css(raw.deep) };
  const night = { ...day, ink: paper, paper: ink };

  // the stage: a dark sheet for the one reversed frame, the letters, then Kern
  const stage = document.createElement('div');
  stage.className = 'cut-stage';
  stage.setAttribute('aria-hidden', 'true');
  const dark = document.createElement('div');
  dark.className = 'cut-dark';
  const canvas = document.createElement('canvas');
  stage.append(dark, type.canvas, canvas);
  type.canvas.style.visibility = 'hidden';
  host.append(stage);

  const W = window.innerWidth;
  const ground = type.base + type.cap * 0.3;
  // px to one of his units; never so tall his hat's off the top (`headroom`: what's up there)
  const s = Math.min(clamp((type.cap * 3.1) / 100, 1.2, 3.4), (ground - headroom) / 110);
  const above = 128 * s;
  const H = above + 16 * s;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  Object.assign(canvas.style, { position: 'absolute', left: '0', top: `${ground - above}px`, width: `${W}px`, height: `${H}px` });
  const g = canvas.getContext('2d');

  // where he comes in, stops, and ends up, in his own units
  const from = -34;
  const stop = Math.max(36, type.left / s - 27);
  // past the name, with room for the ruler if there is any
  const end = Math.min(W / s - 34, Math.max(type.right / s + 4, Math.min(type.right / s + 27, W / s - 82)));
  const speed = Math.max(104, (stop - from) / 1.35);
  const walk = (stop - from) / speed;
  const T = {};
  T.ready = walk;
  T.coil = T.ready + HOLD.ready;
  T.still = T.coil + HOLD.coil;
  T.strike = T.still + HOLD.still;
  T.swing = T.strike + FLASH + HOLD.hang;
  T.sheathe = T.swing + HOLD.swing;
  T.click = T.sheathe + HOLD.sheathe;
  T.tip = T.click + 0.34;
  T.leave = T.tip + 0.62;
  T.whole = T.click + SPLIT;
  T.gone = T.leave + (W / s + 50 - end) / 118;

  const kern = new Kern(day);
  kern.x = from;
  const drops = Array.from({ length: 22 }, (_, i) => {
    const u = (i + chance(i)) / 22;
    const x = type.left + (type.right - type.left) * u;
    return { x, y: type.line.y + type.line.slope * (x - type.line.x), vx: 30 + 150 * chance(i + 7), vy: -60 - 230 * chance(i + 19), r: s * (0.5 + 1.1 * chance(i + 31)), at: u * 0.13 };
  });

  type.draw(-1, 0, false); // once unseen, so nothing's left to set up when he strikes

  let t = 0;
  let through = false;
  let done = false;
  let stopped = false;

  /** What he's doing at `t`. */
  function acting() {
    if (t < T.ready) return walking(t * speed);
    const last = walking(walk * speed);
    if (t < T.coil) return between(last, POSES.ready, ease.both(clamp((t - T.ready) / HOLD.ready)));
    if (t < T.strike) return between(POSES.ready, POSES.coil, ease.out(clamp((t - T.coil) / HOLD.coil)));
    if (t < T.swing) return between(POSES.through, POSES.hang, ease.both(clamp((t - T.strike - FLASH) / HOLD.hang)));
    const loaded = { ...POSES.home, out: 0.36 };
    if (t < T.sheathe) {
      // round and back to the mouth of the sheath, quicker than it can be followed
      const u = ease.both((t - T.swing) / HOLD.swing);
      return { ...between(POSES.hang, loaded, u), out: 0.36, free: u < 0.6 ? 1 : 0, blade: 0.42 - u * 2.2 };
    }
    // slowly, slowly, then home
    if (t < T.click) return { ...loaded, out: 0.36 * (1 - ease.in(clamp((t - T.sheathe) / HOLD.sheathe)) * 0.8 - 0.2 * clamp((t - T.sheathe) / HOLD.sheathe)) };
    if (t < T.tip) return POSES.home;
    if (t < T.leave) {
      const u = (t - T.tip) / 0.62;
      return u < 0.45 ? between(POSES.home, POSES.tip, ease.both(u / 0.45)) : between(POSES.tip, walking(0), ease.both((u - 0.45) / 0.55));
    }
    return walking((t - T.leave) * 118);
  }

  /** The brush stroke he leaves getting from one side to the other. */
  function streak(age) {
    const life = clamp(age / 0.2);
    if (life >= 1) return;
    const a = stop * s;
    const b = end * s;
    for (let i = 0; i < 26; i++) {
      const y = above - s * (5 + 72 * chance(i + 3));
      const head = b - (b - a) * 0.12 * chance(i + 50);
      const tail = a + (b - a) * clamp(ease.out(life) * (1.02 + 0.3 * chance(i + 80)) + 0.18 * chance(i + 60));
      if (tail >= head) continue;
      const w = s * (0.5 + 3.4 * chance(i + 20) ** 2) * (1 - life * 0.7);
      g.beginPath();
      g.moveTo(tail, y);
      g.quadraticCurveTo((tail + head) / 2, y - w, head, y - w * 0.5);
      g.lineTo(head, y + w * 0.5);
      g.quadraticCurveTo((tail + head) / 2, y + w, tail, y);
      g.fillStyle = i % 6 === 1 ? kern.c.red : kern.c.ink;
      g.fill();
    }
  }

  /** The line itself: across everything, then gone, end first. */
  function slash(age) {
    const life = clamp(age / 0.3);
    if (life >= 1) return;
    const x0 = Math.max(0, type.left - 90 * s * 0.6) + (type.right - type.left) * ease.in(life);
    const x1 = Math.min(W, type.right + 90 * s * 0.6);
    const y = (x) => type.line.y + type.line.slope * (x - type.line.x) - (ground - above);
    const w = s * 1.9 * (1 - life) ** 1.5;
    const m = x0 + (x1 - x0) * 0.62;
    g.beginPath();
    g.moveTo(x0, y(x0));
    g.quadraticCurveTo(m, y(m) - w * 2, x1, y(x1));
    g.quadraticCurveTo(m, y(m) + w * 2, x0, y(x0));
    g.fillStyle = kern.c.red;
    g.fill();
  }

  const tick = (time, ms) => {
    const dt = Math.min(0.034, ms / 1000);
    t += dt;
    if (!through && t >= T.strike) {
      through = true;
      onStrike?.();
      kern.jump(end, 420);
      type.canvas.style.visibility = 'visible';
      letters.forEach((l) => (l.style.opacity = '0'));
    }
    const flash = through && t < T.strike + FLASH;
    dark.style.opacity = flash ? 1 : 0;
    kern.c = flash ? night : day;
    if (t < T.ready) kern.x = from + t * speed;
    else if (t < T.strike) kern.x = stop;
    else if (t > T.leave) kern.x = end + (t - T.leave) * 118;
    kern.step(acting(), dt, t);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (through) {
      streak(t - T.strike);
      slash(t - T.strike);
    }
    g.setTransform(dpr * s, 0, 0, dpr * s, 0, above * dpr);
    if (kern.x < W / s + 48) kern.draw(g);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = t - T.click;
    if (c > 0 && c < 1) {
      g.fillStyle = kern.c.red;
      for (const d of drops) {
        const a = c - d.at;
        if (a <= 0 || a > 0.75) continue;
        g.beginPath();
        g.arc(d.x + d.vx * a, d.y - (ground - above) + d.vy * a + 700 * a * a, d.r * (1 - a / 0.75), 0, Math.PI * 2);
        g.fill();
      }
    }
    if (through && !done) type.draw(c, clamp((t - T.strike) / 0.05), flash);
    if (!done && t >= T.whole) {
      done = true;
      letters.forEach((l) => (l.style.opacity = ''));
      type.canvas.style.visibility = 'hidden';
      onDone?.();
    }
    if (t > T.gone && done) stopNow();
  };

  function stopNow() {
    if (stopped) return;
    stopped = true;
    gsap.ticker.remove(tick);
    window.removeEventListener('resize', skip);
    letters.forEach((l) => (l.style.opacity = ''));
    type.drop();
    stage.remove();
    onEnd?.();
  }
  /** Enough: the name's whole again at once, and whoever was waiting hears about it. */
  function skip() {
    const tell = !done;
    done = true;
    stopNow();
    if (tell) onDone?.();
  }
  window.addEventListener('resize', skip);
  gsap.ticker.add(tick);
  return { skip, stop: stopNow };
}
