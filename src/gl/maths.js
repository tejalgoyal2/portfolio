/**
 * The little of 3D maths the cube and the car need. A turn is a quaternion, [x, y, z, w];
 * nothing here changes what it's given.
 */
export const about = ([x, y, z], angle) => {
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
};
/** b, and then a. */
export const after = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  ax * bw + aw * bx + ay * bz - az * by,
  ay * bw + aw * by + az * bx - ax * bz,
  az * bw + aw * bz + ax * by - ay * bx,
  aw * bw - ax * bx - ay * by - az * bz,
];
/** Several, the last one first. */
export const turns = (...qs) => qs.reduce(after);
/** About x, y and z in turn (three.js calls it XYZ). */
export const tilted = (x, y, z = 0) => turns(about([1, 0, 0], x), about([0, 1, 0], y), about([0, 0, 1], z));
export const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((a) => a / l);
};
/** As nine numbers, a row at a time. */
export const rows = ([x, y, z, w]) => [
  1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
  2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
  2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
];
export const linear = (hex) =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
