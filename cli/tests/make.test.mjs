// orc make, with the very examples of docs/models.md: what the guide shows has to work as it stands there. Needs clang 16 and a browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { measure, readGlb } from '../lib/glb.mjs';
import { jpeg } from '../lib/jpeg.mjs';
import { structOf } from '../lib/make.mjs';
import { systemClang } from '../lib/tools.mjs';
import { game, says } from './kit.mjs';

const GUIDE = fs.readFileSync(path.join(import.meta.dirname, '../../docs/models.md'), 'utf8'), shown = (kind) => new RegExp(`\`\`\`${kind}\n([^]*?)\`\`\``).exec(GUIDE)[1];
const skip = systemClang() < 16 && 'no clang 16 here';
const shape = (name, body, more = '') => `namespace models
@derive(Copy)
pub struct ${name} {}
impl carve.Shape for ${name} {
    fn room(f: Self) -> (carve.V3, carve.V3) { (carve.at3(-1.0, -0.1, -0.4), carve.at3(1.0, 1.7, 0.4)) }
    fn body(f: Self, p: carve.V3) -> f32 { ${body} }
    fn paint(f: Self, at: carve.Place) -> carve.Paint { carve.Paint { color: carve.V3.srgb(150u8, 100u8, 60u8) } }
${more}}
`;
const g = game(({ write }) => {
  write('models/baluster.blood', shown('blood'));
  write('models/little_man.blood', shape('LittleMan', 'carve.low(carve.sdf_capsule(p, carve.at3(0.0, 0.2, 0.0), carve.at3(0.0, 1.4, 0.0), 0.18), carve.sdf_capsule(p, carve.at3(0.1, 1.4, 0.0), carve.at3(0.7, 1.4, 0.0), 0.07))', shown('blood part')));
  write('models/little_man.clips.mjs', shown('js'));
  write('models/too_large.blood', shape('TooLarge', 'carve.sdf_sphere(p, 0.8)'));
  write('models/nothing.blood', shape('Nothing', 'p.length() + 1.0'));
  write('models/other.blood', shape('Another', 'carve.sdf_sphere(p, 0.05)'));
});
after(() => g.end());

test('the struct has the name of its file', () => assert.deepEqual(['urn', 'roof_beam', 'arch2_left'].map(structOf), ['Urn', 'RoofBeam', 'Arch2Left']));

test('a picture of one colour, of noise and of an odd size is a whole JPEG in passes', () => {
  let seed = 7;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255;
  for (const [side, point] of [[64, () => 200], [64, next], [33, next], [16, () => 0]]) for (const kind of ['color', 'relief', 'surface']) {
    const b = jpeg(Uint8Array.from({ length: side * side * 3 }, point), side, side, kind), at = b.indexOf(Buffer.from([255, 0xc2]));
    if (point === next) assert.ok(b.length > side * side / 2, 'noise takes room');
    assert.equal(b.readUInt16BE(0), 0xffd8);
    assert.equal(b.readUInt16BE(b.length - 2), 0xffd9);
    assert.deepEqual([b.readUInt16BE(at + 5), b.readUInt16BE(at + 7)], [side, side]);
  }
});

test('wrong names and numbers are told before anything is built', async () => {
  for (const [args, what] of [[[], /needs the name/], [['Urn'], /no name for a shape/], [['urn'], /there is no models\/urn\.blood/], [['baluster', '--size', '9'], /--size is a whole number/], [['baluster', '--triangles', 'many'], /--triangles/]]) {
    const { code, json } = await g.orc('make', ...args, '--json');
    assert.equal(code, 2);
    assert.match(JSON.stringify(json), what);
  }
});

test('the guide\'s baluster becomes a closed model with three pictures', { skip }, async () => {
  const { code, json } = await g.orc('make', 'baluster', '--draft', '--json');
  assert.equal(code, 0, JSON.stringify(json));
  const { facts } = measure(readGlb(g.read('assets/baluster.glb')));
  assert.equal(facts.openEdges, 0);
  assert.ok(facts.triangles > 2000 && facts.triangles <= 3000, `${facts.triangles} triangles`);
  assert.equal(g.read('assets/baluster.glb').toString('latin1').match(/image\/jpeg/g).length, 3);
  // two bytes for each number of a corner, and pictures that weigh little
  assert.equal(readGlb(g.read('assets/baluster.glb')).json.accessors.find((a) => a.type === 'SCALAR').componentType, 5123);
  assert.ok(g.read('assets/baluster.glb').length < 500e3, `${g.read('assets/baluster.glb').length} bytes`);
  assert.ok(fs.existsSync(g.file('.orc/see/model-baluster.png')));
});

test('the guide\'s joints and clips become a figure', { skip }, async () => {
  const { code, json } = await g.orc('make', 'little_man', '--draft', '--json'), told = JSON.stringify(json);
  assert.equal(code, 0, told);
  assert.match(told, /Idle/);
  assert.match(told, /Wave/);
  assert.match(told, /arm\.L/);
});

test('what is wrong with a shape is said in its own words, and no file is left', { skip }, async () => {
  for (const [name, what] of [['too_large', /reaches the side .[xyz] of its room/], ['nothing', /there is nothing/], ['other', /no struct Other/]]) {
    const { code, json } = await g.orc('make', name, '--json');
    assert.equal(code, 1, name);
    assert.ok(says(json, new RegExp(`models/${name}\\.blood`), what), JSON.stringify(json.problems));
    assert.ok(!fs.existsSync(g.file(`assets/${name}.glb`)));
  }
});
