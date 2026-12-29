// orc make: a model out of a shape in the game's folder models/. The shape is a small Blood program for this computer (carve/), and never part of the game.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { inLine } from './line.mjs';
import { model } from './model.mjs';
import { packed } from './pack.mjs';
import { filesIn, findGame, fromBlood } from './project.mjs';
import { options, stopped, tell } from './say.mjs';
import { BLOOD, installs, runBlood, systemClang } from './tools.mjs';

const CARVE = path.join(import.meta.dirname, '../../carve');
export const help = `orc make NAME [--draft] [--size 1024] [--triangles 9000] [--json]
  Makes assets/NAME.glb out of models/NAME.blood: a shape written as formulas, without any other program. Then it judges the
  file as orc model does, with eight pictures on a sheet. Look at the sheet, change the shape, make it again.
  The file has a struct with the file's name, Urn for urn.blood and RoofBeam for roof_beam.blood:
      @derive(Copy)
      pub struct Urn {}
      impl carve.Shape for Urn { fn room(..) .. fn body(..) .. fn paint(..) .. }
  engine/docs/models.md has a whole one and everything it can use. models/NAME.clips.mjs beside it gives a figure its movements.
  --draft        pictures of 512 and a third of the triangles: some seconds instead of half a minute, for finding the shape
  --size         points along one side of its pictures, 256 to 2048. A game shows 512 on low, 1024 on medium and 2048 on high
  --triangles    at most so many: 1000 for a small thing, 9000 for a pillar that one stands before, 25000 for a figure`;

/** The struct that a file has to have: roof_beam.blood gives RoofBeam. */
export const structOf = (name) => name.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join('');

export async function make(argv) {
  const { named, plain } = options(argv, { draft: false, size: true, triangles: true }), game = findGame(), [name] = plain;
  const there = filesIn(path.join(game, 'models')).filter((f) => /^[a-z][a-z0-9_]*\.blood$/.test(f)).map((f) => f.slice(0, -6));
  if (plain.length !== 1) throw stopped('it needs the name of one shape', there.length ? `models/ has: ${there.join(', ')}. For example: orc make ${there[0]}` : 'Write one first: models/urn.blood. engine/docs/models.md shows how.');
  if (!/^[a-z][a-z0-9_]*$/.test(name) || /__|_$/.test(name)) throw stopped(`${name} is no name for a shape`, 'Small letters, digits and _, as in roof_beam. Without .blood.');
  if (!there.includes(name)) throw stopped(`there is no models/${name}.blood`, there.length ? `models/ has: ${there.join(', ')}.` : 'Write it first. engine/docs/models.md shows how.');
  const whole = (k, from, to, other) => { const n = named[k] === undefined ? other : Number(named[k]); if (!Number.isInteger(n) || n < from || n > to) throw stopped(`--${k} is a whole number from ${from} to ${to}`, `For example: --${k} ${other}`); return n; };
  const many = whole('triangles', 100, 200000, 9000), size = whole('size', 256, 2048, named.draft ? 512 : 1024), triangles = named.draft ? Math.max(100, Math.round(many / 3)) : many;
  if (systemClang() < 16) throw stopped('making a model needs clang 16 or newer, and this computer has none', `Install it: ${installs('clang')}`, 'clang');

  const made = await inLine(game, 'orc make', async () => {
    const at = path.join(game, '.orc/make'), own = path.join(at, 'models'), put = (f, text) => { const to = path.join(at, f), old = fs.existsSync(to) ? fs.readFileSync(to) : null; if (!old?.equals(Buffer.from(text))) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, text); } };
    // only what changed is written, so that Blood builds only that anew
    put('workspace.blood', `Workspace {\n    toolchain: "${BLOOD}"\n    members: ["carve", "models"]\n}\n`);
    for (const f of filesIn(CARVE)) put(`carve/${f}`, fs.readFileSync(path.join(CARVE, f)));
    put('models/package.blood', 'Package {\n    name: "models"\n    caps: [.Fs, .Process, .Clock, .Env, .Stdio, .Net, .Scheduler]\n    deps: [Dep { name: "carve", caps: [.Fs, .Stdio, .Clock, .Scheduler] }]\n}\n');
    const wanted = new Set(['package.blood', 'made.blood', ...there.map((n) => `${n}.blood`)]);
    for (const f of filesIn(own)) if (!wanted.has(f)) fs.rmSync(path.join(own, f));
    for (const n of there) put(`models/${n}.blood`, fs.readFileSync(path.join(game, 'models', `${n}.blood`)));
    put('models/made.blood', `namespace models\npub fn main() -> u8 {\n    provide { std.sys.Host, std.tasks.PoolTasks } {\n        let a = std.os.args()\n        carve.run(${structOf(name)} {}, a[0], std.text.parse_u64(a[1]) ?? 512, (std.text.parse_u64(a[2]) ?? 3000).to_u32())\n    }\n}\n`);
    const program = path.join(at, process.platform === 'win32' ? 'made.exe' : 'made'), part = path.join(at, `${name}.part`);
    for (const f of [program, part]) fs.rmSync(f, { force: true });
    const r = await runBlood(['--json', 'build', 'models.main', '--release', '-o', program], { cwd: at });
    if (r.code !== 0 || !fs.existsSync(program)) {
      const said = fromBlood(at, r);
      if (!new RegExp(`struct ${structOf(name)}\\b`).test(fs.readFileSync(path.join(game, 'models', `${name}.blood`), 'utf8'))) return { problems: [{ where: `models/${name}.blood`, what: `it has no struct ${structOf(name)}`, fix: `Write: @derive(Copy) pub struct ${structOf(name)} {} and impl carve.Shape for ${structOf(name)}. See engine/docs/models.md.` }] };
      return { problems: said };
    }
    const from = performance.now(), { code, err } = await new Promise((done, fail) => {
      const child = spawn(program, [part, String(size), String(triangles)], { stdio: ['ignore', 'ignore', 'pipe'] }), parts = [];
      child.stderr.on('data', (d) => parts.push(d));
      child.on('error', fail);
      child.on('close', (c, signal) => done({ code: c ?? signal, err: Buffer.concat(parts).toString().trim() }));
    });
    if (code !== 0) return { problems: [{ where: `models/${name}.blood`, what: err.split('\n').at(-1) || `the shape's program ended with ${code}`, fix: 'Mend the shape. engine/docs/models.md says what room, body and grain have to be.' }] };
    const movements = path.join(game, 'models', `${name}.clips.mjs`);
    let clips = null;
    if (fs.existsSync(movements)) try { clips = (await import(`${pathToFileURL(movements).href}?${Date.now()}`)).default; } catch (e) { return { problems: [{ where: `models/${name}.clips.mjs`, what: e.message.split('\n')[0], fix: 'Mend that file. engine/docs/models.md shows one.' }] }; }
    let glb;
    try { glb = await packed([[name, part]], clips); } catch (e) { return { problems: [{ where: clips ? `models/${name}.clips.mjs` : `models/${name}.blood`, what: e.message.split('\n')[0], fix: clips ? 'Every joint that a clip names has to be among the shape\'s names.' : 'Please report it.' }] }; }
    const file = path.join(game, 'assets', `${name}.glb`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, glb.bytes);
    fs.rmSync(part, { force: true });
    tell(`made assets/${name}.glb in ${((performance.now() - from) / 1000).toFixed(1)}s`);
    return { file, lines: [...err.split('\n').filter((l) => /made into/.test(l)), ...glb.told] };
  });
  if (made.problems) return { verdict: 'fail', problems: made.problems, lines: [] };
  // its own turn in the line: it draws with the viewer
  const answer = await model([made.file]);
  return { ...answer, file: `assets/${name}.glb`, lines: [...made.lines, ...(answer.lines ?? [])] };
}
