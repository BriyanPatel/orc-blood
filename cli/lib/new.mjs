// orc new: a small game that runs, copied from a starter, with a copy of the engine's packages it needs beside it.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CLI } from './browser.mjs';
import { me, quoted } from './open.mjs';
import { filesIn, sum } from './project.mjs';
import { options, stopped } from './say.mjs';
import { BLOOD } from './tools.mjs';

export const help = `orc new NAME --from STARTER [--json]
  Makes the folder NAME with a small game that runs, wins, loses and starts again, and AGENTS.md beside it.
  NAME may be a path, as for git clone. Nothing outside that folder is touched, and one that isn't empty is refused.
  Without --from it names the starters there are.`;

const REPO = process.env.ORC_REPO ? path.resolve(process.env.ORC_REPO) : path.join(CLI, '..');
const starters = () => { const at = path.join(REPO, 'starters'); return fs.existsSync(at) ? fs.readdirSync(at).filter((d) => fs.existsSync(path.join(at, d, 'game/package.blood'))).sort() : []; };
const bare = (text) => text.replace(/\/\/.*$/gm, '');

/** The engine's packages: name to folder. */
function packages() {
  const out = new Map();
  const walk = (folder, deep) => {
    if (deep > 3 || !fs.existsSync(folder)) return;
    const own = path.join(folder, 'package.blood');
    if (fs.existsSync(own)) { const name = /name:\s*"([^"]+)"/.exec(bare(fs.readFileSync(own, 'utf8')))?.[1]; if (name) out.set(name, folder); }
    for (const e of fs.readdirSync(folder, { withFileTypes: true })) if (e.isDirectory() && !e.name.startsWith('.')) walk(path.join(folder, e.name), deep + 1);
  };
  // Every folder in which the engine's workspace has packages.
  const list = path.join(REPO, 'workspace.blood'), members = fs.existsSync(list) ? [...bare(fs.readFileSync(list, 'utf8')).matchAll(/"([\w-]+)(?:\/[^"]*)?"/g)].map((m) => m[1]).filter((d) => fs.existsSync(path.join(REPO, d))) : [];
  for (const top of new Set(['packages', 'kit', ...members])) walk(path.join(REPO, top), 0);
  return out;
}
const needs = (folder) => [...bare(fs.readFileSync(path.join(folder, 'package.blood'), 'utf8')).matchAll(/Dep\s*\{([^}]*)\}/g)].filter((m) => !/source:/.test(m[1])).map((m) => /name:\s*"([^"]+)"/.exec(m[1])?.[1]).filter(Boolean);
/** A package's own files, without its tests, what they read (files/), its example, and the folders in it that hold other packages. */
const own = (folder) => {
  const inner = filesIn(folder).filter((f) => f.endsWith('/package.blood')).map((f) => `${f.split('/')[0]}/`);
  return filesIn(folder).filter((f) => !f.endsWith('_tests.blood') && !/^(files|example)\//.test(f) && !inner.some((i) => f.startsWith(i)));
};

/** The docs of the engine name places in its own repository. In a game the same things lie in engine/. */
const forGames = (text) => text.replace(/\n## Checks\n[\s\S]*?(?=\n## |$)/, '\n').replace(/ — run `node docs\/check-snippets\.mjs`[^.\n]*/, '').replaceAll('`kit/plain`', '`engine/plain`').replaceAll('`cli/CONTRACT.md`', '`engine/cli/CONTRACT.md`');
const FORBIDDEN = 'Use letters, digits, - and _.';

/** Stands in a new game's CREDITS.md until somebody writes who made it. `orc publish` looks for it. */
export const NOBODY = 'Nobody has written it here yet. Write the name you want to be known by; everybody who plays can read it.';

/** Puts a game together in `stage`: what lies in `from`, the engine's packages it needs, and what an agent reads. */
export function assemble(from, stage, name) {
  const have = packages(), engine = new Map(), ask = needs(path.join(from, 'game'));
  for (let p; (p = ask.pop());) {
    if (engine.has(p)) continue;
    if (!have.has(p)) throw stopped(`${path.basename(from)} needs the package ${p}, and the engine has none of that name`, 'The engine\'s repository is not complete. Bring it up to date.');
    engine.set(p, have.get(p));
    ask.push(...needs(have.get(p)));
  }
  const read = (...f) => { try { return fs.readFileSync(path.join(REPO, ...f), 'utf8'); } catch (e) { throw stopped(`the engine's ${f.join('/')} can't be read: ${e.code}`, 'The engine\'s repository is not complete. Bring it up to date.'); } };
  const commit = spawnSync('git', ['-C', REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim() || null, names = [...engine.keys()].sort();
  const write = (file, bytes) => { fs.mkdirSync(path.dirname(path.join(stage, file)), { recursive: true }); fs.writeFileSync(path.join(stage, file), bytes); };
  for (const f of filesIn(from)) if (!f.startsWith('engine/') && f !== 'workspace.blood') write(f, fs.readFileSync(path.join(from, f)));
  const files = {};
  const copy = (f, bytes) => { write(`engine/${f}`, bytes); files[f] = sum(bytes); };
  for (const p of names) {
    const folder = engine.get(p);
    for (const f of own(folder)) { const bytes = fs.readFileSync(path.join(folder, f)); copy(`${p}/${f}`, f.endsWith('.md') ? forGames(bytes.toString()) : bytes); }
    // The kit's example is what an agent reads first. It lies there for reading and is no part of the game. Those of other
    // packages use what lies below the kit, and whoever reads them would build a game that way.
    if (p === 'kit') for (const f of filesIn(path.join(folder, 'example/game'))) copy(`${p}/example/game/${f}`, fs.readFileSync(path.join(folder, 'example/game', f)));
  }
  for (const f of ['LICENSE-MIT', 'LICENSE-APACHE', 'THIRD-PARTY-NOTICES.md']) copy(f, read(f));
  copy('cli/CONTRACT.md', read('cli/CONTRACT.md'));
  // What an agent has to read must lie in the game: it may never see the engine's repository.
  for (const f of ['blood.md', 'first-page.md']) copy(`docs/${f}`, forGames(read('docs', f)));
  write('engine/sums.json', `${JSON.stringify({ from: 'ORC BLOOD', commit, files }, null, 1)}\n`);
  write('workspace.blood', `Workspace {\n    toolchain: "${BLOOD}"\n    members: [${['game', ...names.map((p) => `engine/${p}`)].map((m) => `"${m}"`).join(', ')}]\n}\n`);
  // What isn't the engine's own is fetched by its sum, at the first `orc check`.
  const fetches = [path.join(from, 'game'), ...engine.values()].some((f) => /source:/.test(bare(fs.readFileSync(path.join(f, 'package.blood'), 'utf8'))));
  if (fetches) write('package.lock', read('package.lock'));
  write('AGENTS.md', read('docs/AGENTS.template.md').replace(/^# AGENTS\.md$/m, `# ${name}: for agents`));
  // Some agents look for a file of their own name. Both only lead to AGENTS.md, so there is one text to keep true.
  write('CLAUDE.md', '@AGENTS.md\n');
  write('GEMINI.md', '@./AGENTS.md\n');
  // The game is somebody's own from now on, and orc doesn't guess whose. What the starter brings stays named.
  const credits = path.join(from, 'CREDITS.md'), began = fs.existsSync(credits) ? fs.readFileSync(credits, 'utf8').replace(/^#.*\n+/, '').trim() : 'A starter of the ORC BLOOD engine.';
  write('CREDITS.md', `# Credits of ${name}\n\n## Who made this game\n${NOBODY}\n\n## What is by others\nNothing yet. For each file in \`assets/\` that somebody else made: the file, who made it, where it is from, and its licence. Each sound, model, picture and font needs its line in just this form, also one you made yourself: \`- assets/NAME.glb: WHO MADE IT, LICENCE\`.\n\n## What it began from\nThe starter \`${path.basename(from)}\` of the ORC BLOOD engine. ${began}\n`);
  write('.gitignore', '/.orc/\n/publish/\n/publish.html\n.blood/\n');
  return { names, commit };
}

export async function create(argv) {
  const { named, plain } = options(argv, { from: true });
  const all = starters();
  if (!all.length) throw stopped('there are no starters here', `They lie in ${path.join(REPO, 'starters')}. Bring the engine's repository up to date.`);
  if (named.from === undefined || !all.includes(named.from)) throw stopped(named.from === undefined ? 'it does not say which starter' : `there is no starter ${named.from}`, `There are: ${all.join(', ')}. For example: orc new ${plain[0] ?? 'my-game'} --from ${all[0]}`);
  if (plain.length !== 1) throw stopped('it needs one name for the new folder', `For example: orc new my-game --from ${named.from}`);
  const to = path.resolve(plain[0]), name = path.basename(to), from = path.join(REPO, 'starters', named.from), taken = () => stopped(`${plain[0]} is there already and not empty`, 'Take another name.');
  if (!/^[A-Za-z0-9]([A-Za-z0-9._ -]*[A-Za-z0-9_-])?$/.test(name) || /\s$/.test(plain[0])) throw stopped(`"${name}" is no good name for a folder`, FORBIDDEN);
  const there = fs.lstatSync(to, { throwIfNoEntry: false });
  if (there?.isSymbolicLink()) throw stopped(`${plain[0]} is a link to somewhere else`, 'Name the folder itself.');
  if (there && (!there.isDirectory() || fs.readdirSync(to).some((f) => f !== '.git'))) throw taken();

  // Made aside and then moved, so that nobody ever finds half a game.
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const stage = fs.mkdtempSync(path.join(path.dirname(to), `.${name}-`));
  let names, commit;
  try {
    ({ names, commit } = assemble(from, stage, name));
    fs.mkdirSync(to, { recursive: true });
    // engine/ first: of two that make the same game at once, only one can move it there.
    for (const f of ['engine', ...fs.readdirSync(stage).filter((x) => x !== 'engine')]) try { fs.renameSync(path.join(stage, f), path.join(to, f)); } catch (e) { if (['ENOTEMPTY', 'EEXIST'].includes(e.code)) throw taken(); throw e; }
  } finally { fs.rmSync(stage, { recursive: true, force: true }); }
  return {
    verdict: 'pass', folder: plain[0], starter: named.from, engine: names, commit,
    lines: [`Made ${plain[0]} from the starter ${named.from}, with the engine's ${names.join(', ') || 'nothing'}.`, 'Next:', `  cd ${quoted(plain[0])}`, '  orc check        # is all well?', '  orc see          # what does it look like?', 'Then read AGENTS.md there.', 'To play it, a person runs this and stops it with Ctrl+C:', `  ${me()} open ${quoted(to)}`], play: `${me()} open ${quoted(to)}`,
    unchecked: ['whether it builds on this computer: orc check does that'],
  };
}
