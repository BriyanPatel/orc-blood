#!/usr/bin/env node
// Brings engine packages here from the game they are made in. Until the switch that game is their home: they are
// changed there and only copied here, so nobody edits packages/ by hand (tools/check-copied.mjs).
// Usage: node tools/copy-packages.mjs CHECKOUT [NAME...]    from CHECKOUT/engine/NAME; without names all that are here
// It takes what is committed there and nothing else, stages the copy, and commits nothing: look, test, commit.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), list = path.join(root, 'packages/copied.json'), [from, ...names] = process.argv.slice(2);
const stop = (why) => { console.error(`copy-packages: ${why}`); process.exit(1); };
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
if (!from || !fs.existsSync(path.join(from, 'engine'))) stop('say where the engine is: node tools/copy-packages.mjs CHECKOUT [NAME...]');
const copied = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : {};
for (const name of names.length ? names : Object.keys(copied)) {
  const there = `engine/${name}`, here = `packages/${name}`;
  if (!/^[a-z][a-z0-9_]*$/.test(name) || !fs.existsSync(path.join(from, there, 'package.blood'))) stop(`there is no package ${name} in ${there}`);
  if (git(from, 'status', '--porcelain', '--', there)) stop(`${there} has changes that aren't committed. Commit them there first`);
  if (git(root, 'status', '--porcelain', '--', here)) stop(`${here} has changes here. Look at them first: git status ${here}`);
  if (!copied[name] && fs.existsSync(path.join(root, here))) stop(`${here} is there already and isn't a copy`);
  fs.rmSync(path.join(root, here), { recursive: true, force: true });
  for (const line of git(from, 'ls-tree', '-r', '-z', `HEAD:${there}`).split('\0').filter(Boolean)) {
    const [, mode, blob, file] = /^(\d+) \w+ (\w+)\t([\s\S]*)$/.exec(line), to = path.join(root, here, file);
    if (mode !== '100644' && mode !== '100755') stop(`${there}/${file} is a link or another repo`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, execFileSync('git', ['-C', from, 'cat-file', 'blob', blob], { maxBuffer: 1 << 28 }), { mode: mode === '100755' ? 0o755 : 0o644 });
  }
  git(root, 'add', '-A', '--', here);
  copied[name] = git(from, 'rev-parse', `HEAD:${there}`);
  const got = git(root, 'write-tree', `--prefix=${here}/`);
  if (got !== copied[name]) stop(`the copy of ${name} isn't what it was there (${got}, not ${copied[name]})`);
  console.log(`${name}: ${copied[name].slice(0, 12)}`);
}
fs.writeFileSync(list, `${JSON.stringify(Object.fromEntries(Object.entries(copied).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2)}\n`);
git(root, 'add', '--', 'packages/copied.json');
