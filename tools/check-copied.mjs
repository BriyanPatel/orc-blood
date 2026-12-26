#!/usr/bin/env node
// Whether every package in packages/ is what tools/copy-packages.mjs brought. Git gives a folder with the same files
// the same number in every repo, and packages/copied.json holds that number from where the package came.
// Usage: node tools/check-copied.mjs [--staged]     of HEAD, or of the next commit (.githooks)
import { execFileSync } from 'node:child_process';

const staged = process.argv.includes('--staged');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const maybe = (...a) => { try { return git(...a); } catch { return ''; } };
process.chdir(git('rev-parse', '--show-toplevel'));
const list = maybe('show', `${staged ? '' : 'HEAD'}:packages/copied.json`), copied = list ? JSON.parse(list) : {};
const files = staged ? git('ls-files', '--', 'packages') : maybe('ls-tree', '-r', '--name-only', 'HEAD', '--', 'packages');
const here = new Set(files.split('\n').filter((f) => f.split('/').length > 2).map((f) => f.split('/')[1]));
let bad = 0;
const say = (text) => { bad += 1; console.error(`FAIL ${text}`); };
for (const name of here) if (!copied[name]) say(`packages/${name} isn't in packages/copied.json. Packages come here with tools/copy-packages.mjs; a new one of ours belongs in another folder, such as kit/`);
for (const [name, want] of Object.entries(copied)) {
  const got = maybe(...(staged ? ['write-tree', `--prefix=packages/${name}/`] : ['rev-parse', `HEAD:packages/${name}`]));
  if (got !== want) say(`packages/${name} isn't what was copied. It is changed in the game it comes from, not here. Take your change back (git checkout origin/main -- packages/${name}) and ask the engine's thread for it`);
}
if (bad) process.exit(1);
console.log(`check-copied: ${Object.keys(copied).length} packages as they were copied`);
