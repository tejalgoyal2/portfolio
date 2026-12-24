import { token } from './colours';

/**
 * The name, as a drawing that can come apart: ten letters cut along one line
 * into twenty halves. Each half is a small mesh, so the part by the cut moves
 * first and the rest trails after it, and halves that come near each other join
 * the way drops do (their shapes are blurred together and cut off at a level).
 *
 * They go home the way iron goes to a magnet. Each half hangs, feels the pull and
 * trembles, then goes, slowly and then all at once. The side of it that's nearer
 * goes first and the rest is drawn out behind. The two halves of a letter pull up
 * just short of each other, reach across, and snap shut.
 *
 * The letters are the page's own (`home`: the masthead's), drawn exactly where
 * the page has them. They can start somewhere else (`from`: the same letters at
 * another size, mid-screen, say). Then the halves open, stream across the page,
 * and only close up as they settle where they belong.
 */
export const HOME = 2.26; // s, from coming apart to being whole, at home
const HANG = 0.4; // s: they hang open at least this long before the pull gets them
const FLY = 0.82; // s, each half's own journey
const NX = 12;
const NY = 9;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const chance = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

const VS_LETTER = `#version 300 es
precision highp float;
in vec2 p; // 0..1 across the half; y runs from the cut (0) outwards (1)
in vec4 cell; // the letter's box at home: x, y, w, h
in vec4 tex; // and in the atlas
in vec4 who; // which side (-1 top, 1 bottom), its place in the line, two dice
uniform vec2 S,mid;uniform vec3 cut,from;uniform float t,cap,ride;
out vec2 uv;out vec2 at;out float far,open;
float go(float x){return x<=0.?0.:x>=1.?1.:1.-pow(1.-x,3.);}
float both(float x){x=clamp(x,0.,1.);return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)/2.;}
// how far a magnet has got something: barely, barely, there
float pull(float w){float x=clamp(w,0.,1.);return 1.-pow(1.-pow(x,2.7),1.7);}
void main(){
  float x=cell.x+p.x*cell.z;
  float line=cut.x+cut.y*(x-cut.z);
  float edge=who.x<0.?cell.y:cell.y+cell.w;
  float y=mix(line,edge,p.y);
  at=vec2(x,y);
  uv=tex.xy+vec2(p.x,(y-cell.y)/cell.w)*tex.zw;
  far=abs(y-line);
  float q=clamp(far/cap,0.,1.);
  vec2 c=vec2(cell.x+cell.z*.5,mix(line,edge,.5)); // its middle, at home
  vec2 cs=from.xy+(c-mid)*from.z; // and where that starts
  vec2 way=c-cs;vec2 to=way/max(length(way),1.);
  vec2 r=vec2(x,y)-c;
  // it opens along the line, T to L; the cut edge goes first and what's further off trails it
  float s=t-who.y*.13-q*.15;
  float e=go(s/.42);
  // then the pull. No two feel it at the same moment
  float off=${HANG.toFixed(2)}+who.y*.16+who.z*.26+(who.x>0.?.05:0.);
  float w=(t-off)/${FLY.toFixed(2)};
  float ahead=dot(r,to)/cap; // the near side of it leads, the far side follows
  float v=w+ahead*.3*smoothstep(1.4,.85,w);
  float h=ride>=0.?ride:pull(v);
  float speed=ride>=0.?0.:pull(w+.06)-pull(w-.06);
  float nerve=ride>=0.?0.:smoothstep(-.3,.02,w)*smoothstep(.34,.05,w);
  float near_=smoothstep(.62,1.,w);
  e*=1.-near_;
  // home, the halves hold off a moment and reach for each other
  float snap=t-off-${(FLY + 0.05).toFixed(2)};
  float shut=clamp(snap/.13,0.,1.);shut*=shut*shut;
  float gap=ride>=0.?0.:near_*(1.-shut)*.17;
  open=clamp(e+gap*3.,0.,1.);
  // drawn out along the way it's going, so it's thinner across it
  vec2 side=vec2(-to.y,to.x);
  r=to*dot(r,to)+side*dot(r,side)/(1.+speed*2.4);
  float a=who.x*(who.w-.45)*(.3*e+.5*sin(3.14159*clamp(w,0.,1.))*step(ride,0.));
  r=vec2(r.x*cos(a)-r.y*sin(a),r.x*sin(a)+r.y*cos(a));
  vec2 d=vec2(who.x*cap*(.17+.10*who.z),who.x*cap*(.25+.13*who.w))*e;
  d.x+=sin(q*3.2+t*4.6+who.y*7.)*cap*.075*e;
  d.y+=sin(p.x*3.4+t*4.4+who.y*13.)*cap*.075*e;
  d+=to*cap*.05*nerve*sin(t*58.+who.z*40.+ahead*2.)+to*cap*.09*nerve*max(0.,ahead); // it feels it
  d.y+=who.x*cap*gap;
  d.y-=who.x*cap*.13*gap/.17*(1.-q)*(1.-q)*sin(3.14159*p.x); // reaching across
  float ring=snap-.13;d.y+=ring>0.&&ride<0.?who.x*sin(ring*44.)*exp(-ring*13.)*cap*.035*(.35+q):0.;
  vec2 o=c+r+d; // where it'd be at home
  float k=from.z;
  vec2 away=cs+(r+d)*k; // and at the start
  // round, along the field, not straight
  vec2 bow=side*length(way)*sin(3.14159*sqrt(clamp(h,0.,1.)))*(ride>=0.?0.:who.x*(.07+.17*who.z));
  o=mix(away,o,h)+bow;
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

const mixed = (scale, h) => scale + (1 - scale) * h;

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

/** A letter set's own frame: where its line is, how big it is. */
function measure(letters) {
  const boxes = letters.map((l) => l.getBoundingClientRect());
  const left = Math.min(...boxes.map((b) => b.left));
  const right = Math.max(...boxes.map((b) => b.right));
  return { boxes, left, right, x: (left + right) / 2, y: boxes[0].top + boxes[0].height / 2, w: right - left };
}

/** The same name, whole, on a canvas of its own (for the film to stand up in 3D). */
export function setName(letters, scale = 2) {
  const { font, k, rise, drop, cap, boxes, left, right } = face(letters);
  const pad = Math.ceil(cap * 0.2);
  const base = boxes[0].top + (boxes[0].height - rise - drop) / 2 + rise;
  const top = base - cap - pad;
  const w = right - left + pad * 2;
  const h = cap * 1.35 + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const g = canvas.getContext('2d');
  letters.forEach((l, i) => {
    g.setTransform(scale * k, 0, 0, scale * k, (boxes[i].left - left + pad) * scale, (base - top) * scale);
    g.font = font;
    g.fillText(l.textContent, 0, 0);
  });
  return { canvas, w: canvas.width / scale, h: canvas.height / scale, x: left - pad, y: top, cap, base, line: cutLine(base, cap, left, right) };
}

const cutLine = (base, cap, left, right) => ({ y: base - cap * 0.47, slope: -0.035, x: (left + right) / 2 });

function face(letters) {
  const cs = getComputedStyle(letters[0]);
  const m = measure(letters);
  // set at 200px and scaled, so the face picks its display cut whatever size the name is
  const k = parseFloat(cs.fontSize) / 200;
  const font = `860 200px ${cs.fontFamily}`;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const t = probe.measureText('H');
  return { ...m, k, font, rise: t.fontBoundingBoxAscent * k, drop: t.fontBoundingBoxDescent * k, cap: t.actualBoundingBoxAscent * k };
}

export function letterpress(home, from = null) {
  const colours = { ink: token('--ink'), paper: token('--paper'), red: token('--red') };
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const A = program(gl, VS_LETTER, FS_LETTER, ['p', 'cell', 'tex', 'who']);
  const B = program(gl, VS_FULL, FS_BLUR, ['p']);
  const C = program(gl, VS_FULL, FS_INK, ['p']);
  if (!A || !B || !C) return null;

  const { boxes, left, right, k, font, rise, drop, cap, x: midX, y: midY, w: wide } = face(home);
  const base = boxes[0].top + (boxes[0].height - rise - drop) / 2 + rise;
  // the start: the same letters, `scale` times the size, about another middle
  const f = from ? measure(from) : null;
  const start = f ? { x: f.x, y: f.y, scale: f.w / wide } : { x: midX, y: midY, scale: 1 };
  const put = (v) => start.y + (v - midY) * start.scale; // a height at home, at the start
  const room = cap * 1.8;
  const W = window.innerWidth;
  const top = Math.max(0, Math.floor(Math.min(base - cap - room, put(base - cap) - room * start.scale)));
  const H = Math.min(window.innerHeight, Math.ceil(Math.max(base + room, put(base) + room * start.scale))) - top;
  const dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(4.5e6 / (W * H))));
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
  home.forEach((l, i) => {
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

  const line = cutLine(base, cap, left, right);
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
    // as it stands at the start
    cap: cap * start.scale,
    base: put(base),
    left: start.x + (left - midX) * start.scale,
    right: start.x + (right - midX) * start.scale,
    line: { y: put(line.y), slope: line.slope, x: start.x },
    /**
     * `t` seconds since they came apart (0 or less: whole, with the cut in them if
     * `crack`). `ride` from 0 to 1 instead puts it, whole, that far along the way home.
     */
    draw(t, { crack = 0, reversed = false, ride = -1 } = {}) {
      gl.bindVertexArray(vao);
      gl.useProgram(A.p);
      bind(atlas, 0);
      gl.uniform2f(A.u('S'), W, H);
      gl.uniform3f(A.u('cut'), line.y - top, line.slope, line.x);
      gl.uniform1f(A.u('t'), Math.max(0, t));
      gl.uniform1f(A.u('ride'), ride);
      gl.uniform2f(A.u('mid'), midX, midY - top);
      gl.uniform3f(A.u('from'), start.x, start.y - top, start.scale);
      gl.uniform1f(A.u('cap'), cap);
      gl.uniform1f(A.u('gauge'), Math.max(3.2, cap / 17));
      gl.uniform1f(A.u('crack'), crack * clamp((HOME * 0.98 - t) / 0.3)); // it heals
      gl.bindFramebuffer(gl.FRAMEBUFFER, sharp.f);
      gl.viewport(0, 0, sharp.w, sharp.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, grid.length / 2, cells.length * 2);
      gl.disable(gl.BLEND);

      gl.bindVertexArray(flat);
      const goo = t <= 0 ? 0 : clamp(t / 0.12) * clamp((HOME * 1.02 - t) / 0.2);
      if (goo > 0) {
        gl.useProgram(B.p);
        const r = (cap * mixed(start.scale, clamp((t - HANG) / FLY)) * 0.034) / 2.2; // how far apart two halves can be and still reach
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
