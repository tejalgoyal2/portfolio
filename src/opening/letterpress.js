import { token } from './colours';
import { BLUR_FS, BODY_FS, BODY_VS, COVER_FS, FULL_VS, GLYPH_FS, GLYPH_VS, LAST, RHO, SKIN_FS, STRAND_FS, STRAND_VS } from './goo';

/**
 * The name, as something that can come apart: ten letters cut along one line
 * into twenty halves, in ink that's alive.
 *
 * The halves slide open with threads of ink between them. Then each feels the
 * pull. Strands shoot out of it and take hold where it belongs, the letter
 * empties into them, and comes up again at the other end: out from where the
 * strands landed, along its stems, into its corners. The two halves reach
 * across the cut, close over it, and the skin tightens into type.
 *
 * The letters are the page's own (`home`: the masthead's), drawn exactly where
 * the page has them. They can start somewhere else (`from`: the same letters at
 * another size, mid-screen, say). If they don't, the halves only open and close.
 *
 * How it's drawn is in goo.js.
 */
export const HOME = LAST; // s, from coming apart to being whole, at home
const NX = 10;
const NY = 10;
const LONG = 40; // pieces along a strand

const chance = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One row (or column) of a distance transform: how far, squared, to the nearest `f` of 0. */
function sweep(g, at, step, n, f, v, z) {
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  f[0] = g[at];
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    f[q] = g[at + q * step];
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    v[++k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    g[at + q * step] = f[r] + (q - r) * (q - r);
  }
}

/** How far each pixel of a picture is from the edge of the ink in it, in pixels; less than 0 inside. */
export function distances(alpha, w, h) {
  const n = w * h;
  const out = new Float32Array(n);
  const into = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = alpha[i * 4 + 3] / 255;
    const d = 0.5 - a;
    out[i] = a >= 1 ? 0 : a <= 0 ? 1e20 : Math.max(0, d) ** 2;
    into[i] = a >= 1 ? 1e20 : a <= 0 ? 0 : Math.max(0, -d) ** 2;
  }
  const m = Math.max(w, h);
  const f = new Float64Array(m);
  const v = new Uint16Array(m);
  const z = new Float64Array(m + 1);
  for (const g of [out, into]) {
    for (let x = 0; x < w; x++) sweep(g, x, w, h, f, v, z);
    for (let y = 0; y < h; y++) sweep(g, y * w, 1, w, f, v, z);
  }
  for (let i = 0; i < n; i++) out[i] = Math.sqrt(out[i]) - Math.sqrt(into[i]);
  return out;
}

function program(gl, vs, fs, attribs) {
  const p = gl.createProgram();
  // (nothing here waits for the answer: the browser builds them all side by side)
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(p, sh);
  }
  attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  const seen = {};
  return { p, ok: () => gl.getProgramParameter(p, gl.LINK_STATUS), u: (n) => (seen[n] ??= gl.getUniformLocation(p, n)) };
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

/** A canvas with everything on it built, or being built. */
function press() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  gl.getExtension('KHR_parallel_shader_compile');
  return {
    canvas,
    gl,
    glyph: program(gl, GLYPH_VS, GLYPH_FS, ['p', 'cell', 'tex', 'who']),
    body: program(gl, BODY_VS, BODY_FS, ['p', 'cell', 'tex', 'who', 'root']),
    strand: program(gl, STRAND_VS, STRAND_FS, ['p', 'root', 'who', 'look']),
    cover: program(gl, FULL_VS, COVER_FS, ['p']),
    blur: program(gl, FULL_VS, BLUR_FS, ['p']),
    skin: program(gl, FULL_VS, SKIN_FS, ['p']),
  };
}
let spare = null;
/** Have one standing by, so the letters needn't wait for it. */
export function warmPress() {
  spare ||= press();
}

export function letterpress(home, from = null) {
  const colours = { ink: token('--ink'), paper: token('--paper'), red: token('--red') };
  const made = spare || press();
  spare = null;
  if (!made) return null;
  const { canvas, gl, glyph, body, strand, cover, blur, skin } = made;
  if (![glyph, body, strand, cover, blur, skin].every((p) => p.ok())) return null;

  const { boxes, left, right, k, font, rise, drop, cap, x: midX, y: midY, w: wide } = face(home);
  const base = boxes[0].top + (boxes[0].height - rise - drop) / 2 + rise;
  // the start: the same letters, `scale` times the size, about another middle
  const f = from ? measure(from) : null;
  const start = f ? { x: f.x, y: f.y, scale: f.w / wide } : { x: midX, y: midY, scale: 1 };
  const put = (v) => start.y + (v - midY) * start.scale; // a height at home, at the start
  const room = cap * 0.9;
  const W = window.innerWidth;
  const top = Math.max(0, Math.floor(Math.min(base - cap - room, put(base - cap) - room * start.scale)));
  const H = Math.min(window.innerHeight, Math.ceil(Math.max(base + room, put(base) + room * start.scale))) - top;
  const dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(4.5e6 / (W * H))));
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  Object.assign(canvas.style, { position: 'absolute', left: '0', top: `${top}px`, width: `${W}px`, height: `${H}px` });
  const line = cutLine(base, cap, left, right);
  const rho = cap * RHO;

  // each letter by itself on a sheet, so neighbours that overlap don't share ink:
  // once as it is, at the screen's own sharpness, and once as distances, with room round it
  const lay = (pad, q) => {
    const cells = boxes.map((b) => ({ x: b.left - pad, y: base - top - cap - pad, w: b.width + pad * 2, h: cap * 1.3 + pad * 2 }));
    const sheet = document.createElement('canvas');
    sheet.width = Math.ceil(cells.reduce((s, c) => s + c.w + 4, 0) * q);
    sheet.height = Math.ceil(cells[0].h * q);
    const g = sheet.getContext('2d', { willReadFrequently: q === 1 });
    let sx = 0;
    home.forEach((l, i) => {
      const c = cells[i];
      g.setTransform(q * k, 0, 0, q * k, (sx + pad) * q, (cap + pad) * q);
      g.font = font;
      g.fillText(l.textContent, 0, 0);
      Object.assign(c, { sx, u: (sx * q) / sheet.width, uw: (c.w * q) / sheet.width, vh: (c.h * q) / sheet.height });
      sx += c.w + 4;
    });
    return { cells, sheet, g };
  };
  const sharp = lay(Math.ceil(cap * 0.14), dpr);
  const wide_ = lay(Math.ceil(rho * 5.2), 1);

  const texture = (w, h, from_, kind = gl.RGBA16F) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    if (from_ instanceof HTMLCanvasElement) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from_);
    else gl.texImage2D(gl.TEXTURE_2D, 0, kind, w, h, 0, kind === gl.R16F ? gl.RED : gl.RGBA, kind === gl.RGBA8 ? gl.UNSIGNED_BYTE : gl.FLOAT, from_ || null);
    for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
    return x;
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const letters = texture(0, 0, sharp.sheet);
  const aw = wide_.sheet.width;
  const ah = wide_.sheet.height;
  const far = distances(wide_.g.getImageData(0, 0, aw, ah).data, aw, ah);
  const map = texture(aw, ah, far, gl.R16F);

  // somewhere to work things out: not at a retina screen's full sharpness, the skin's too smooth to need it
  const surface = (sharpness, kind = gl.RGBA8) => {
    const w = Math.round(W * sharpness);
    const h = Math.round(H * sharpness);
    const x = kind === gl.RGBA8 ? texture(w, h, null, kind) : texture(w, h);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
    return { x, f: fb, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  };
  const fine = Math.min(dpr, 1.25);
  const field = surface(fine, gl.RGBA16F);
  if (!field.ok) return null;
  const tight = [surface(fine), surface(fine)];
  const loft = [surface(0.5, gl.RGBA16F), surface(0.5, gl.RGBA16F)];
  const into = (to) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null);
    gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
  };

  /** The two spots in half a letter with the most ink round them, not too near each other. */
  let deep = 0;
  const holds = (c, side) => {
    const spots = [];
    const pad = Math.ceil(rho * 5.2);
    for (let y = pad; y < c.h - pad; y += 2)
      for (let x = pad; x < c.w - pad; x += 2) {
        const px = c.x + x;
        const cutY = line.y - top + line.slope * (px - line.x);
        const off = (c.y + y - cutY) * side;
        if (off < cap * 0.1 || off > cap * 0.44) continue;
        const d = -far[Math.round(y) * aw + Math.round(c.sx + x)];
        if (d > 1) spots.push([d, px, c.y + y]);
      }
    spots.sort((a, b) => b[0] - a[0]);
    const one = spots[0] || [1, c.x + c.w / 2, line.y - top];
    const two = spots.find((s) => Math.hypot(s[1] - one[1], s[2] - one[2]) > cap * 0.34 && s[0] > one[0] * 0.45) || one;
    deep = Math.max(deep, one[0]);
    return [one[1], one[2], two[1], two[2]];
  };

  const whole = [];
  const halves = [];
  const strands = [];
  boxes.forEach((_, i) => {
    const place = i / (boxes.length - 1);
    const a = sharp.cells[i];
    whole.push(a.x, a.y, a.w, a.h, a.u, 0, a.uw, a.vh, 0, place, 0, 0);
    const c = wide_.cells[i];
    for (const side of [-1, 1]) {
      const n = i * 2 + (side + 1) / 2;
      const who = [side, place, chance(n + 3), chance(n + 47)];
      const h = holds(c, side);
      halves.push(c.x, c.y, c.w, c.h, c.u, 0, c.uw, c.vh, ...who, ...h);
      const bow = (m) => (chance(n * 7 + m) - 0.5) * 0.44;
      const put_ = (x, y, thick, b, late, bead = 0) => strands.push(x, y, 0, 0, ...who, thick, b, late, bead);
      put_(h[0], h[1], 0.05 + 0.02 * chance(n + 9), bow(1), 0);
      put_(h[2], h[3], 0.032 + 0.018 * chance(n + 19), bow(2), 0.05);
      // and a few fine ones feeling about, some of which come to nothing much
      put_(h[0] + cap * 0.1 * (chance(n + 5) - 0.5), h[1], 0.014, bow(3) * 1.9, -0.05);
      put_(h[2], h[3], 0.018, bow(4) * 1.7, 0.1);
      put_(h[0], h[1], 0.03 + 0.02 * chance(n + 21), bow(5) * 2.2, 0.06 + 0.12 * chance(n + 31), 1);
    }
  });

  const grid = (nx, ny) => {
    const out = [];
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const q = (i, j) => [(x + i) / nx, (y + j) / ny];
        out.push(...q(0, 0), ...q(1, 0), ...q(0, 1), ...q(1, 0), ...q(1, 1), ...q(0, 1));
      }
    return out;
  };
  const buffer = (data) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  };
  /** A mesh, drawn once for each row of `each` (`n` vec4s to a row). */
  const set = (mesh, each = null, n = 0) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer(mesh);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    if (each) buffer(each);
    for (let i = 1; i <= n; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, n * 16, (i - 1) * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    const count = each ? each.length / (n * 4) : 0;
    return () => {
      gl.bindVertexArray(vao);
      if (each) gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 2, count);
      else gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 2);
    };
  };
  const drawWhole = set(grid(1, 1), whole, 3);
  const drawHalves = set(grid(NX, NY), halves, 4);
  const drawStrands = set(grid(1, LONG), strands, 3);
  const drawFull = set([-1, -1, 3, -1, -1, 3]);

  const load = (p, t, tex) => {
    gl.useProgram(p.p);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(p.u('S'), W, H);
    gl.uniform2f(p.u('mid'), midX, midY - top);
    gl.uniform3f(p.u('cut'), line.y - top, line.slope, line.x);
    gl.uniform3f(p.u('from'), start.x, start.y - top, start.scale);
    gl.uniform1f(p.u('t'), t);
    gl.uniform1f(p.u('cap'), cap);
    gl.uniform1f(p.u('rho'), rho);
    gl.uniform1f(p.u('stay'), from ? 0 : 1);
    return p;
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
      const ink = reversed ? colours.paper : colours.ink;
      const loose = t > 0 && ride < 0;
      gl.clearColor(0, 0, 0, 0);
      if (loose) {
        into(field);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE); // (they add up: see goo.js)
        const b = load(body, t, map);
        gl.uniform1f(b.u('deep'), deep);
        for (const home_ of [0, 1]) {
          gl.uniform1f(b.u('home'), home_);
          drawHalves();
        }
        load(strand, t, map);
        drawStrands();
        gl.disable(gl.BLEND);
      }
      if (loose) {
        load(cover, t, field.x);
        into(tight[0]);
        drawFull();
        const b = load(blur, t, tight[0].x);
        const smear = (to, from_, dx, dy) => {
          gl.bindTexture(gl.TEXTURE_2D, from_.x);
          gl.uniform2f(b.u('d'), dx / W, dy / H);
          into(to);
          drawFull();
        };
        smear(loft[0], tight[0], cap * 0.024, 0);
        smear(loft[1], loft[0], 0, cap * 0.024);
        smear(tight[1], tight[0], cap * 0.0085, 0);
        smear(tight[0], tight[1], 0, cap * 0.0085);
      }
      into(null);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (loose) {
        const s = load(skin, t, tight[0].x);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, loft[1].x);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(s.u('b'), 1);
        gl.uniform3f(s.u('ink'), ...ink);
        gl.uniform3f(s.u('red'), ...colours.red);
        gl.uniform3f(s.u('paper'), ...colours.paper);
        drawFull();
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const g = load(glyph, loose ? t : 0, letters);
      gl.uniform3f(g.u('ink'), ...ink);
      gl.uniform3f(g.u('red'), ...colours.red);
      gl.uniform1f(g.u('ride'), Math.max(0, ride));
      gl.uniform1f(g.u('crack'), crack);
      gl.uniform1f(g.u('home'), 0);
      drawWhole();
      if (loose) {
        gl.uniform1f(g.u('home'), 1);
        gl.uniform1f(g.u('ride'), 1);
        gl.uniform1f(g.u('crack'), 0);
        drawWhole();
      }
      gl.disable(gl.BLEND);
    },
    drop() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
