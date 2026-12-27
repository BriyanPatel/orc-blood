// Feed profiles to Bloodshot. The exporter batches pieces of like finish in the same mesh.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

export const tau = 2 * Math.PI;
const { sin, cos } = Math;
const pieces = new Map();
const zero = [0,0,0];
export function part(material, shape, at = zero, angles = zero, scale = [1,1,1]) {
  const [a,b,c] = angles;
  const rotate = ([x,y,z]) => {
    [y,z] = [y*cos(a)-z*sin(a), y*sin(a)+z*cos(a)];
    [x,z] = [x*cos(b)+z*sin(b), z*cos(b)-x*sin(b)];
    return [x*cos(c)-y*sin(c), x*sin(c)+y*cos(c), z];
  };
  if (!pieces.has(material)) pieces.set(material, []);
  pieces.get(material).push([...rotate([scale[0],0,0]), ...rotate([0,scale[1],0]), ...rotate([0,0,scale[2]]), ...at, ...shape]);
}
export const turn = (points, sides = 16, crease = 32) => [1,points.length,sides,crease,...points.flat()];
export const plate = (points, depth, bevel = 0) => [2,points.length,depth,bevel,...points.flat()];
export const sweep = (sections, sides = 12, steps = 1, wide = [1,0,0]) => [3,sections.length,sides,steps,...wide,...sections.flat()];
export const rock = (detail, phase) => [4,detail,phase,0];
export const slab = (x,y,z,r) => [5,0,r,r ? 1 : 0,x,y,z];
export const oval = (detail = 1) => [6,detail,0,0];
// Bake detail into the vertex colours. Keep the original material factors and normals.
function paint(doc, raw, brush) {
  const buffers = [raw];
  for (const {primitives} of doc.meshes) for (const {attributes, material} of primitives) {
    const acc = doc.accessors[attributes.POSITION], view = doc.bufferViews[acc.bufferView];
    const colors = Buffer.alloc(acc.count*12);
    for (let i=0;i<acc.count;i++) {
      const start = view.byteOffset + (acc.byteOffset || 0) + i*view.byteStride;
      const rgb = brush(...[0,4,8].map(j => raw.readFloatLE(start+j)), material);
      assert(rgb.length === 3 && rgb.every(v => v >= 0 && v <= 1));
      rgb.forEach((v,j) => colors.writeFloatLE(v, i*12+j*4));
    }
    const bufferView = doc.bufferViews.length;
    doc.bufferViews.push({buffer:0, byteOffset:doc.buffers[0].byteLength, byteLength:colors.length, target:34962});
    doc.buffers[0].byteLength += colors.length;
    attributes.COLOR_0 = doc.accessors.length;
    doc.accessors.push({bufferView, componentType:5126, count:acc.count, type:'VEC3'});
    buffers.push(colors);
  }
  return Buffer.concat(buffers);
}

export function forge() {
  const floats = [];
  for (const [[hex, rough = .55, metal = 0, glow = 0], list] of pieces) {
    const linear = [16,8,0].map(shift => ((hex >> shift & 255) / 255) ** 2.2);
    floats.push(...linear, rough, metal, glow, list.length);
    for (const p of list) floats.push(...p);
  }
  pieces.clear();
  assert(floats.every(Number.isFinite));
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'parts-'));
  try {
    const data = Buffer.alloc(floats.length*4);
    floats.forEach((v,i) => data.writeFloatLE(v,4*i));
    fs.writeFileSync(path.join(folder, 'plan.bin'), data);
    execFileSync(path.resolve(process.argv[2]), [], {cwd:folder});
    const raw = fs.readFileSync(path.join(folder, 'forge.glb'));
    const end = 20 + raw.readUInt32LE(12);
    const doc = JSON.parse(raw.toString('utf8', 20, end));
    assert(!doc.cameras && !doc.extensionsUsed && doc.materials.length <= 8);
    for (const node of doc.nodes) {
      assert.deepEqual(node.matrix, [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
      delete node.matrix;
    }
    return { doc, binary: raw.subarray(end+8), header: raw.subarray(0,20) };
  } finally { fs.rmSync(folder, {recursive:true, force:true}); }
}

export function save(starter, name, brush, bake) {
  const {doc,binary,header} = forge();
  doc.materials.forEach((m,i) => { m.name = name + '_' + i; });
  let data = brush ? paint(doc,binary,brush) : binary;
  if (bake) data = bake(doc,data);
  assert.equal(doc.buffers[0].byteLength,data.length);
  const text = JSON.stringify(doc);
  const json = Buffer.from(text.padEnd(Math.ceil(text.length/4)*4));
  const bytes = Buffer.concat([header, json, Buffer.alloc(8), data]);
  bytes.writeUInt32LE(data.length,20+json.length);
  bytes.write('BIN\0',24+json.length);
  bytes.writeUInt32LE(bytes.length,8);
  bytes.writeUInt32LE(json.length,12);
  const triangles = doc.meshes.flatMap(m => m.primitives).reduce((n,p) => n + doc.accessors[p.indices].count/3, 0);
  assert(triangles > 0 && (doc.images ?? []).every(image => image.bufferView != null));
  fs.writeFileSync(path.resolve(import.meta.dirname, '..', starter, 'assets', name+'.glb'), bytes);
  console.log(name, triangles, 'triangles,', bytes.length, 'bytes');
}
