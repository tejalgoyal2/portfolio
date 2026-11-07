// Packs the Blender models beside this (made by scripts/blender) into the small files the
// page's own renderer reads (src/gl/solid.js): node scripts/models/bake.mjs IN.glb OUT.bin
//
//   u32     how long the JSON is
//   JSON    { n, i, scale, materials: [[r, g, b, metalness, roughness, er, eg, eb]], parts: [{ from, count, at }] }
//   i16 ×4  a corner of it: x, y, z over `scale`, and its material   (n of them)
//   i8  ×4  which way it faces                                        (n of them)
//   u16     the triangles                                             (i of them)
//
// A part is something that moves by itself, with its middle at `at`: the body, then each wheel.
// A material called a lamp's (`lamp` in the JSON) is lit from outside.
import { readFileSync, writeFileSync } from 'node:fs';

const [, , from, to] = process.argv;
const file = readFileSync(from);
const long = file.readUInt32LE(12);
const g = JSON.parse(file.subarray(20, 20 + long).toString());
const bin = file.subarray(20 + long + 8);
const read = (id) => {
  const a = g.accessors[id];
  const v = g.bufferViews[a.bufferView];
  const Kind = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
  const each = { VEC3: 3, SCALAR: 1 }[a.type];
  const at = (v.byteOffset || 0) + (a.byteOffset || 0);
  if (v.byteStride && v.byteStride !== each * Kind.BYTES_PER_ELEMENT) throw new Error('interleaved');
  return new Kind(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + a.count * each * Kind.BYTES_PER_ELEMENT));
};
const turn = ([x, y, z, w], [a, b, c]) => {
  const [tx, ty, tz] = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)];
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
};

const corners = [];
const parts = [];
const lamps = new Set();
const materials = (g.materials || [{}]).map((m) => {
  const p = m.pbrMetallicRoughness || {};
  const k = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
  return [...(p.baseColorFactor || [1, 1, 1]).slice(0, 3), p.metallicFactor ?? 1, p.roughnessFactor ?? 1, ...(m.emissiveFactor || [0, 0, 0]).map((v) => v * k)];
});
const lampFor = new Map();
const lamp = (id) => {
  // the headlights get a material of their own, with no light in it but what they're given
  if (!lampFor.has(id)) lampFor.set(id, materials.push([...materials[id].slice(0, 5), 0, 0, 0]) - 1);
  lamps.add(lampFor.get(id));
  return lampFor.get(id);
};
const walk = (id, chain, part) => {
  const node = g.nodes[id];
  if (node.matrix || node.scale) throw new Error('only moved and turned, please');
  const here = [...chain, node];
  const mine = /^pv_wheel\d$/.test(node.name) ? [] : part;
  if (mine !== part) parts.push(mine);
  if (node.mesh !== undefined)
    for (const p of g.meshes[node.mesh].primitives) {
      const [pos, nor] = [read(p.attributes.POSITION), read(p.attributes.NORMAL)];
      const base = corners.length;
      const m = /^(headlights|headlightsPod\d)$/.test(node.name) ? lamp(p.material) : p.material || 0;
      for (let i = 0; i < pos.length; i += 3) {
        let [v, n] = [[...pos.subarray(i, i + 3)], [...nor.subarray(i, i + 3)]];
        for (const k of [...here].reverse()) {
          if (k.rotation) [v, n] = [turn(k.rotation, v), turn(k.rotation, n)];
          if (k.translation) v = v.map((a, j) => a + k.translation[j]);
        }
        corners.push({ v, n, m });
      }
      for (const i of read(p.indices)) mine.push(base + i);
    }
  for (const k of node.children || []) walk(k, here, mine);
};
const body = [];
parts.push(body);
for (const id of g.scenes[g.scene || 0].nodes) walk(id, [], body);

// the same corner twice is one corner
const seen = new Map();
const kept = [];
const same = corners.map((c) => {
  const key = [...c.v, ...c.n].map((x) => x.toFixed(5)).join() + c.m;
  if (!seen.has(key)) seen.set(key, kept.push(c) - 1);
  return seen.get(key);
});
const about = parts.map((list, i) => {
  if (!i) return [0, 0, 0];
  const all = list.map((k) => corners[k].v);
  return [0, 1, 2].map((a) => (Math.min(...all.map((v) => v[a])) + Math.max(...all.map((v) => v[a]))) / 2);
});
const lo = [0, 1, 2].map((a) => Math.min(...kept.map((c) => c.v[a])));
const hi = [0, 1, 2].map((a) => Math.max(...kept.map((c) => c.v[a])));
const scale = Math.max(...lo.map(Math.abs), ...hi.map(Math.abs));
const [xyz, dir, tri] = [new Int16Array(kept.length * 4), new Int8Array(kept.length * 4), new Uint16Array(parts.flat().length)];
kept.forEach((c, i) => {
  c.v.forEach((v, a) => (xyz[i * 4 + a] = Math.round((v / scale) * 32767)));
  xyz[i * 4 + 3] = c.m;
  const l = Math.hypot(...c.n);
  c.n.forEach((v, a) => (dir[i * 4 + a] = Math.round((v / l) * 127)));
});
let at = 0;
const list = parts.map((p, i) => {
  p.forEach((k, j) => (tri[at + j] = same[k]));
  const part = { from: at, count: p.length, at: about[i].map((v) => +v.toFixed(5)) };
  at += p.length;
  return part;
});
const r = (v) => +v.toFixed(5);
let json = JSON.stringify({ n: kept.length, i: tri.length, scale: r(scale), size: hi.map((v, a) => r(v - lo[a])), lamps: [...lamps], materials: materials.map((m) => m.map(r)), parts: list });
while ((4 + json.length) % 4) json += ' ';
const head = Buffer.alloc(4);
head.writeUInt32LE(json.length);
writeFileSync(to, Buffer.concat([head, Buffer.from(json), Buffer.from(xyz.buffer), Buffer.from(dir.buffer), Buffer.from(tri.buffer)]));
console.log(to, `${kept.length} corners, ${tri.length / 3} triangles, ${parts.length} parts, ${materials.length} materials`);
