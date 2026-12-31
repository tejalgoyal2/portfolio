import { slow } from '../life/pace';

/**
 * The little of WebGL2 this page needs, shared by everything that draws with it: the
 * opening (src/opening/film.js, letterpress.js) and the two solid things, the cube and the
 * car (solid.js). Nothing here waits for a shader: the browser builds them all side by
 * side, off the page's own thread, and `built` says when.
 */
// no graphics card (or a browser told not to use it): the processor's drawing every pixel, so
// it starts out light instead of finding out the slow way
const BY_HAND = /swiftshader|llvmpipe|softpipe|software|basic render/i;
let asked = false;
const ask = (gl) => {
  asked = true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  if (BY_HAND.test(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) slow(2);
};

export function context(options, canvas = document.createElement('canvas')) {
  const gl = canvas.getContext('webgl2', { alpha: true, depth: false, ...options });
  if (gl && !asked) ask(gl);
  gl?.getExtension('KHR_parallel_shader_compile');
  return gl;
}

export function program(gl, vs, fs, attribs) {
  const p = gl.createProgram();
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

/** Resolves once they're all built (at once, in a browser that can't say), without holding anything up. */
export async function built(gl, programs) {
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  while (ext && !gl.isContextLost() && !programs.every((p) => gl.getProgramParameter(p.p, ext.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 12));
}

/** Resolves once everything asked for so far has been drawn. Anything that has to know that (reading it back, another size) would hold the page up till then. */
export async function settled(gl) {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  do await new Promise((r) => setTimeout(r, 4));
  while (mark && !gl.isContextLost() && gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED);
  gl.deleteSync(mark);
}

/** A picture (or a canvas, or a video's frame), the right way up. (An ImageBitmap's already `premultiplied`, or it isn't.) */
export function picture(gl, from, { sharp = false, premultiplied = false } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplied);
  if (from) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, sharp ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (sharp) {
    // seen at a slant, and smaller than it is
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  return t;
}
