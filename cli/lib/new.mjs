// orc new: a small game that runs, copied from a starter, with a copy of the engine's packages it needs beside it.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CLI } from './browser.mjs';
import { filesIn, sum } from './project.mjs';
import { options, stopped } from './say.mjs';
import { BLOOD } from './tools.mjs';

export const help = `orc new NAME --from STARTER [--json]
  Makes the folder NAME with a small game that runs, wins, loses and starts again, and AGENTS.md beside it.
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
  for (const top of ['packages', 'kit']) walk(path.join(REPO, top), 0);
  return out;
}
const needs = (folder) => [...bare(fs.readFileSync(path.join(folder, 'package.blood'), 'utf8')).matchAll(/Dep\s*\{([^}]*)\}/g)].filter((m) => !/source:/.test(m[1])).map((m) => /name:\s*"([^"]+)"/.exec(m[1])?.[1]).filter(Boolean);
/** A package's own files, without its tests and without the folders in it that hold other packages. */
const own = (folder) => {
  const inner = filesIn(folder).filter((f) => f.endsWith('/package.blood')).map((f) => `${f.split('/')[0]}/`);
  return filesIn(folder).filter((f) => !f.endsWith('_tests.blood') && !inner.some((i) => f.startsWith(i)));
};

export async function create(argv) {
  const { named, plain } = options(argv, { from: true });
  const all = starters();
  if (!all.length) throw stopped('there are no starters here', `They lie in ${path.join(REPO, 'starters')}. Bring the engine's repository up to date.`);
  if (named.from === undefined || !all.includes(named.from)) throw stopped(named.from === undefined ? 'it does not say which starter' : `there is no starter ${named.from}`, `There are: ${all.join(', ')}. For example: orc new ${plain[0] ?? 'my-game'} --from ${all[0]}`);
  if (plain.length !== 1) throw stopped('it needs one name for the new folder', `For example: orc new my-game --from ${named.from}`);
  const to = path.resolve(plain[0]), name = path.basename(to), from = path.join(REPO, 'starters', named.from);
  if (!/^[A-Za-z0-9][A-Za-z0-9._ -]*$/.test(name)) throw stopped(`${name} is no good name for a folder`, 'Use letters, digits and - only.');
  if (fs.existsSync(to) && (!fs.statSync(to).isDirectory() || fs.readdirSync(to).some((f) => f !== '.git'))) throw stopped(`${plain[0]} is there already and not empty`, 'Take another name.');

  const have = packages(), engine = new Map(), ask = needs(path.join(from, 'game'));
  for (let p; (p = ask.pop());) {
    if (engine.has(p)) continue;
    if (!have.has(p)) throw stopped(`the starter ${named.from} needs the package ${p}, and the engine has none of that name`, 'The engine\'s repository is not complete. Bring it up to date.');
    engine.set(p, have.get(p));
    ask.push(...needs(have.get(p)));
  }
  const write = (file, bytes) => { fs.mkdirSync(path.dirname(path.join(to, file)), { recursive: true }); fs.writeFileSync(path.join(to, file), bytes); };
  for (const f of filesIn(from)) if (!f.startsWith('engine/') && f !== 'workspace.blood') write(f, fs.readFileSync(path.join(from, f)));
  const files = {};
  const copy = (f, bytes) => { write(`engine/${f}`, bytes); files[f] = sum(bytes); };
  for (const [p, folder] of [...engine].sort()) for (const f of own(folder)) copy(`${p}/${f}`, fs.readFileSync(path.join(folder, f)));
  for (const f of ['LICENSE-MIT', 'LICENSE-APACHE', 'THIRD-PARTY-NOTICES.md']) if (fs.existsSync(path.join(REPO, f))) copy(f, fs.readFileSync(path.join(REPO, f)));
  // What an agent has to read must lie in the game: it may never see the engine's repository.
  for (const f of ['blood.md', 'first-page.md']) if (fs.existsSync(path.join(REPO, 'docs', f))) copy(`docs/${f}`, fs.readFileSync(path.join(REPO, 'docs', f)));
  const commit = spawnSync('git', ['-C', REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim() || null;
  write('engine/sums.json', `${JSON.stringify({ from: 'ORC BLOOD', commit, files }, null, 1)}\n`);
  write('workspace.blood', `Workspace {\n    toolchain: "${BLOOD}"\n    members: [${['game', ...[...engine.keys()].sort().map((p) => `engine/${p}`)].map((m) => `"${m}"`).join(', ')}]\n}\n`);
  write('AGENTS.md', fs.readFileSync(path.join(REPO, 'docs/AGENTS.template.md'), 'utf8').replace(/^# AGENTS\.md$/m, `# ${name}: for agents`));
  write('.gitignore', '/.orc/\n.blood/\n');
  return {
    verdict: 'pass', folder: plain[0], starter: named.from, engine: [...engine.keys()].sort(), commit,
    lines: [`Made ${plain[0]} from the starter ${named.from}, with the engine's ${[...engine.keys()].sort().join(', ') || 'nothing'}.`, 'Next:', `  cd ${plain[0]}`, '  orc check        # is all well?', '  orc see          # what does it look like?', 'Then read AGENTS.md there.'],
    unchecked: ['whether it builds on this computer: orc check does that'],
  };
}
