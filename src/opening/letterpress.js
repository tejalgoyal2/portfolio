import { token } from './colours';
import { EDGE_FS, FULL_VS, HALF_FS, HALF_VS, LAST, RHO, SKIN_FS, WHOLE_FS, WHOLE_VS } from './flow';

/**
 * The name, as something that can come apart: ten letters cut along one line
 * into twenty halves, which slide open, are carried off in a current, and close
 * up again as they settle where they belong.
 *
 * The letters are the page's own (`home`: the masthead's), drawn exactly where
 * the page has them. They can start somewhere else (`from`: the same letters at
 * another size, mid-screen, say), and be `seen` somewhere else again by the time
 * they come apart. If they don't, the halves only open and close.
 *
 * How they move, and how two halves become one, is in flow.js.
 */
export const HOME = LAST; // s, from coming apart to being whole, at home
const NX = 14;
const NY = 14;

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
    whole: program(gl, WHOLE_VS, WHOLE_FS, ['p', 'cell', 'tex', 'who']),
    half: program(gl, HALF_VS, HALF_FS, ['p', 'cell', 'tex', 'who']),
    edge: program(gl, HALF_VS, EDGE_FS, ['p', 'cell', 'tex', 'who']),
    skin: program(gl, FULL_VS, SKIN_FS, ['p']),
  };
}
let spare = null;
/** Have one standing by, so the letters needn't wait for it. */
export function warmPress() {
  spare ||= press();
}

export function letterpress(home, from = null, seen = null) {
  const colours = { ink: token('--ink'), paper: token('--paper'), red: token('--red') };
  const made = spare || press();
  spare = null;
  if (!made) return null;
  const { canvas, gl, whole, half, edge, skin } = made;
  if (![whole, half, edge, skin].every((p) => p.ok())) return null;

  const { boxes, left, right, k, font, rise, drop, cap, x: midX, y: midY, w: wide } = face(home);
  const base = boxes[0].top + (boxes[0].height - rise - drop) / 2 + rise;
  // the start: the same letters, `scale` times the size, about another middle
  const f = from ? measure(from) : null;
  const start = f ? { x: f.x, y: f.y, scale: f.w / wide } : { x: midX, y: midY, scale: 1 };
  // where they are when they come apart: the film may have moved the page under them (`seen`)
  const apart = seen ? { x: seen.x(start.x), y: seen.y(start.y), scale: start.scale * seen.scale } : start;
  const put = (v, at = start) => at.y + (v - midY) * at.scale; // a height at home, at the start
  const room = cap * 0.9;
  const W = window.innerWidth;
  const top = Math.max(0, Math.floor(Math.min(base - cap - room, ...[start, apart].map((at) => put(base - cap, at) - room * at.scale))));
  const H = Math.min(window.innerHeight, Math.ceil(Math.max(base + room, ...[start, apart].map((at) => put(base, at) + room * at.scale)))) - top;
  const dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(4.5e6 / (W * H))));
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  Object.assign(canvas.style, { position: 'absolute', left: '0', top: `${top}px`, width: `${W}px`, height: `${H}px` });
  const line = cutLine(base, cap, left, right);
  const rho = cap * RHO;

  // each letter by itself on a sheet, so neighbours that overlap don't share ink:
  // once as it is, at the screen's own sharpness, and once as distances, with room round it
  const lay = (pad, q, read = false) => {
    const cells = boxes.map((b) => ({ x: b.left - pad, y: base - top - cap - pad, w: b.width + pad * 2, h: cap * 1.3 + pad * 2 }));
    const sheet = document.createElement('canvas');
    sheet.width = Math.ceil(cells.reduce((s, c) => s + c.w + 4, 0) * q);
    sheet.height = Math.ceil(cells[0].h * q);
    const g = sheet.getContext('2d', { willReadFrequently: read });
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
  const q = Math.min(1.6, dpr);
  const roomy = lay(Math.ceil(rho * 5.2), q, true);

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
  const aw = roomy.sheet.width;
  const ah = roomy.sheet.height;
  const far = distances(roomy.g.getImageData(0, 0, aw, ah).data, aw, ah);
  for (let i = 0; i < far.length; i++) far[i] /= q; // (in CSS px, like everything else)
  const map = texture(aw, ah, far, gl.R16F);

  // where the distances add up. The skin's smooth, so it needn't be at a retina screen's full sharpness
  const fine = Math.min(dpr, 1.5);
  const field = { w: Math.round(W * fine), h: Math.round(H * fine) };
  field.x = texture(field.w, field.h);
  field.f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, field.f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, field.x, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
  const into = (to) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null);
    gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
  };

  const rows = (cells, sides) =>
    cells.flatMap((c, i) => sides.flatMap((side) => [c.x, c.y, c.w, c.h, c.u, 0, c.uw, c.vh, side, i / (cells.length - 1), 0, 0]));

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
  const drawWhole = set(grid(1, 1), rows(sharp.cells, [0]), 3);
  const drawSkins = set(grid(NX, NY), rows(roomy.cells, [-1, 1]), 3);
  const drawHalves = set(grid(NX, NY), rows(sharp.cells, [-1, 1]), 3);
  const drawFull = set([-1, -1, 3, -1, -1, 3]);

  const load = (p, t, tex, at = apart) => {
    gl.useProgram(p.p);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(p.u('S'), W, H);
    gl.uniform2f(p.u('mid'), midX, midY - top);
    gl.uniform2f(p.u('row'), left, right - left);
    gl.uniform3f(p.u('cut'), line.y - top, line.slope, line.x);
    gl.uniform3f(p.u('from'), at.x, at.y - top, at.scale);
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
      gl.enable(gl.BLEND);
      if (loose) {
        into(field);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.blendFunc(gl.ONE, gl.ONE); // (they add up: see flow.js)
        load(half, t, map);
        drawSkins();
      }
      into(null);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (loose) {
        gl.uniform3f(load(skin, t, field.x).u('ink'), ...ink);
        drawFull();
      }
      const p = load(loose ? edge : whole, t, letters, ride < 0 ? apart : start);
      gl.uniform3f(p.u('ink'), ...ink);
      gl.uniform3f(p.u('red'), ...colours.red);
      if (loose) drawHalves();
      else {
        gl.uniform1f(p.u('ride'), Math.max(0, ride));
        gl.uniform1f(p.u('crack'), crack);
        drawWhole();
      }
      gl.disable(gl.BLEND);
    },
    drop() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
