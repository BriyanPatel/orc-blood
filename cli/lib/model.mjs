// orc model: is this .glb fit for a game, and what does it look like? Numbers and mistakes by counting (glb.mjs), eight
// views drawn by the engine itself, and the outline in black: a model that can't be told by its outline can't be read in
// a game either.
import fs from 'node:fs';
import path from 'node:path';
import { lookAt, measure, reach, readGlb } from './glb.mjs';
import { CLI } from './browser.mjs';
import { inLine } from './line.mjs';
import { assemble } from './new.mjs';
import { png } from './png.mjs';
import { build, findGame, short } from './project.mjs';
import { options, stopped } from './say.mjs';
import { Stage } from './stage.mjs';
import { HOME, PARTS, wrong } from './tools.mjs';

/** The engine itself is broken: that says nothing about the model, for better or worse. */
const fault = (what) => Object.assign(stopped(what, 'This is a fault of the engine and not of the model. Bring its repository up to date.', 'the engine'), { engine: true });

export const help = `orc model FILE.glb [--out SHEET.png] [--json]
  Measures a model and says what is wrong with it and what to do: size in metres, which way up and forward, triangles and
  their order, holes, thin faces, normals, colours, pictures and parts. Then one sheet shows it from eight sides, drawn by
  the engine, and its outline in black from four. Look at the sheet: front has to be the front.
  The front looks to -z, up is +y, one unit is a metre, and the kit moves whole files: a part that moves is a file of its
  own, with its origin at the joint.
  WRONG makes it fail. LOOK may be meant so.`;

// Where the eye is, seen from the model's middle. The front looks to -z, so the eye that sees it stands there.
const VIEWS = [
  ['front', [0, 0, -1]], ['its left', [-1, 0, 0]], ['back', [0, 0, 1]], ['its right', [1, 0, 0]],
  ['above', [0, 1, 0]], ['below', [0, -1, 0]], ['front, from its left above', [-1, 0.7, -1]], ['back, from its right above', [1, 0.7, 1]],
];
const OUTLINES = [0, 1, 4, 6];
const WIDTH = 360, HEIGHT = 270, LENS = 30;

/** The viewer, built once for each state of the engine. */
async function viewer() {
  const home = path.join(HOME, 'viewer'), stage = path.join(home, 'new'), game = path.join(home, 'game');
  const web = path.join(process.env.ORC_REPO ? path.resolve(process.env.ORC_REPO) : path.join(CLI, '..'), 'kit/example/game/web.blood');
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  try {
    assemble(path.join(CLI, 'viewer'), stage, 'viewer');
    fs.copyFileSync(web, path.join(stage, 'game/web.blood'));      // the same in every game
  } catch (e) { throw fault(`the engine is not complete: ${e.message}`); }
  // The files go over the old ones, so that Blood builds only what is new.
  for (const f of ['engine', 'game']) fs.rmSync(path.join(game, f), { recursive: true, force: true });
  fs.cpSync(stage, game, { recursive: true });
  const made = await build(game);
  if (!made.module) throw fault(`its viewer doesn't build: ${made.problems[0].where ?? ''} ${made.problems[0].what}`);
  return { game, bytes: made.bytes };
}

const back = (eye) => eye.map((x) => -x);
/** Metres from the middle of every picture to its upper edge: one for all, so that they can be compared. */
const tall = (flat) => Math.max(...VIEWS.map(([, eye]) => { const [x, y] = reach(flat, back(eye)); return Math.max(y, x * HEIGHT / WIDTH); })) * 1.15 || 1;

const outline = (flat, eye, half) => {
  // As wide as the picture, and twice as fine.
  const { size, mask } = lookAt(flat, back(eye), WIDTH * 2, half * WIDTH / HEIGHT), above = (WIDTH - HEIGHT) / 2;
  return png(WIDTH, HEIGHT, (x, y) => {
    const u = x * 2, v = (y + above) * 2;
    return 255 - Math.round((mask[v * size + u] + mask[v * size + u + 1] + mask[(v + 1) * size + u] + mask[(v + 1) * size + u + 1]) * 255 / 4);
  });
};

/** Eight pictures by the engine, or why there are none. */
async function views(bytes, flat, half) {
  const { lo, hi } = flat.box;
  return inLine(path.join(HOME, 'viewer'), 'orc model', async () => {
    const { game, bytes: wasm } = await viewer(), stage = await Stage.open(game, wasm, { width: WIDTH, height: HEIGHT, files: { 'model.glb': bytes } });
    try {
      const middle = lo.map((x, k) => (x + hi[k]) / 2), radius = Math.hypot(...lo.map((x, k) => hi[k] - x)) / 2, far = half / Math.tan(LENS / 2 * Math.PI / 180) + radius * 0.5, taken = [], unseen = [];
      let refused = null;
      const shoot = async (way) => {
        const long = Math.hypot(...way), eye = middle.map((x, k) => x + way[k] / long * far);
        // From straight above, up on the picture has to be some side: a hair's breadth off the vertical decides it.
        if (!way[0] && !way[2]) eye[2] += far * 0.0005 * way[1];
        const seen = await stage.do('look', eye, middle, LENS) && await stage.do('draw');
        if (seen?.problem) { refused = seen.problem; return null; }
        return seen ? stage.bare() : null;
      };
      if (stage.stands) await stage.do('go', 1);
      for (const [label, way] of VIEWS) { const shot = await shoot(way); if (!shot) break; taken.push({ png: shot, label }); }
      // Once more without the model: what is the same then was never the model.
      if (taken.length === VIEWS.length && await stage.do('start', { seed: '1', level: 1, orders: [{ kind: 'hold', held: ['hide'], look: [0, 0], wheel: 0, steps: 1 }] }) && await stage.do('go', 1)) {
        for (const [i, [label, way]] of VIEWS.entries()) { const shot = await shoot(way); if (!shot) break; if (await stage.differ(taken[i].png, shot) < 0.0005) unseen.push(label); }
      }
      const own = await stage.problems(), broken = own[0];
      // Whether the file is refused, the engine says in a sentence. Everything else that goes wrong here is its own fault.
      if (broken) throw fault(`it can't draw the model: ${broken.where ? `${broken.where}: ` : ''}${broken.what.split('\n')[0]}`);
      if (refused) return { taken: [], hints: [], problems: [{ where: 'the engine', what: refused, fix: 'That is what the engine says when it loads the file. Export it so that it fits.' }] };
      const what = `nothing of it is to be seen from ${unseen.length === VIEWS.length ? 'any side' : unseen.map((v) => `"${v}"`).join(', ')}`, fix = 'The backs of faces aren\'t drawn. Look at the order of its triangles and its size, or give a sheet a second side.';
      return { taken, problems: unseen.length === VIEWS.length ? [{ where: 'the views', what, fix }] : [], hints: unseen.length && unseen.length < VIEWS.length ? [{ where: 'the views', what, fix }] : [] };
    } finally { await stage.close(); }
  });
}

export async function model(argv) {
  const { named, plain } = options(argv, { out: true });
  if (plain.length !== 1) throw stopped('it needs one file', 'For example: orc model assets/ship.glb');
  const file = path.resolve(plain[0]);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw stopped(`there is no file ${plain[0]}`, 'Models are .glb files, in a game below assets/.');
  const bytes = fs.readFileSync(file), name = path.basename(file).replace(/\.glb$/i, '');
  let found;
  try { found = measure(readGlb(bytes)); } catch (e) {
    if (e.name !== 'Stopped') throw e;
    return { verdict: 'fail', file: plain[0], problems: [{ where: plain[0], what: e.message, fix: e.fix }], lines: [] };
  }
  const { facts, flat } = found, problems = [...found.problems], hints = [...found.hints], unchecked = [], lines = [];
  let game = null;
  try { game = findGame(); } catch { /* it may lie anywhere */ }
  const out = named.out ? path.resolve(named.out) : path.join(game ?? HOME, game ? '.orc/see' : 'models', `model-${name}.png`), shown = game && !named.out ? short(game, out) : named.out ?? out;
  let sheet = null, broken = null;
  if (facts.triangles && !flat.bad) {
    const half = tall(flat), missing = Object.keys(PARTS).map((p) => [PARTS[p].name, wrong(p)]).filter(([, w]) => w), none = { taken: [], problems: [], hints: [] };
    if (missing.length) unchecked.push(`how the engine draws it, and whether it loads: ${missing.map((x) => x.join(' ')).join(', ')}. Run: orc doctor --install`);
    const seen = missing.length ? none : await views(bytes, flat, half).catch((e) => { if (!e.engine) throw e; broken = e; return none; });
    problems.push(...seen.problems);
    hints.push(...seen.hints);
    const all = [...seen.taken, ...OUTLINES.map((i) => ({ png: outline(flat, VIEWS[i][1], half), label: `outline: ${VIEWS[i][0]}` }))];
    const paper = missing.length ? null : await Stage.paper();
    if (paper) try {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      // Whole or not at all: two may look at the same model.
      const next = `${out}.${process.pid}`;
      fs.writeFileSync(next, await paper.sheet(all, { width: WIDTH, height: HEIGHT, columns: 4 }));
      fs.renameSync(next, out);
      sheet = shown;
    } finally { await paper.close(); }
  }
  if (facts.size) {
    const { x, y, z } = facts.size;
    lines.push(`${plain[0]}: ${x} m wide (x), ${y} m high (y), ${z} m deep (z), its lowest place at y ${facts.lowest}`);
    lines.push(`${facts.triangles} triangles, ${facts.materials} materials${facts.paintedCorners ? ', painted corners' : ''}, ${facts.pictures.length} pictures, ${facts.openEdges} open edges, left and right ${Math.round(facts.alike['left and right'] * 100)}% alike`);
    lines.push(`parts: ${facts.parts.slice(0, 12).map((p) => `${p.name} (${p.triangles})`).join(', ')}${facts.parts.length > 12 ? `, and ${facts.parts.length - 12} more` : ''}`);
    if (sheet) lines.push(`sheet: ${sheet}`);
    unchecked.push('whether the front looks to -z and whether it is what you wanted: look at the sheet');
  }
  // With a fault of its own the model fails; else a broken engine can't say anything about it.
  const verdict = problems.length ? 'fail' : broken ? 'void' : 'pass';
  if (broken) problems.push({ where: broken.where, what: broken.message, fix: broken.fix });
  return { verdict, file: plain[0], ...(sheet && { sheet }), ...facts, problems, hints, unchecked, lines };
}
