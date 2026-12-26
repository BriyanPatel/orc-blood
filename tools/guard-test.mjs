#!/usr/bin/env node
// Gives the guard things that it has to refuse and things that it has to let through, in throwaway repos.
// Usage: node tools/guard-test.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const guard = path.join(import.meta.dirname, 'guard.mjs'), base = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-test-'));
const ME = '1+someone@users.noreply.github.com', WORDS = 'secret castle\nzorgblatt';
let bad = 0, many = 0;
// Put together here, so that the guard doesn't find them in this very file.
const at = (a, b) => `${a}@${b}`, folder = ['', 'Users', 'somebody', 'x'].join('/'), key = `gh${'p'}_${'a'.repeat(36)}`;

function repo(files, { mail = ME, message = 'one', then } = {}) {
  const dir = fs.mkdtempSync(path.join(base, 'r')), env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'a', GIT_COMMITTER_NAME: 'a', GIT_AUTHOR_EMAIL: mail, GIT_COMMITTER_EMAIL: mail, ORC_BLOOD_PRIVATE_WORDS: WORDS };
  for (const k of ['GIT_DIR', 'GIT_INDEX_FILE', 'GIT_WORK_TREE']) delete env[k];
  const git = (...a) => execFileSync('git', a, { cwd: dir, env, stdio: 'pipe' });
  const put = (fs_) => { for (const [n, c] of Object.entries(fs_)) { fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true }); if (c === null) fs.rmSync(path.join(dir, n)); else fs.writeFileSync(path.join(dir, n), c); } git('add', '-A'); };
  git('init', '-q', '-b', 'main'); put(files);
  const run = (...a) => spawnSync('node', [guard, ...a], { cwd: dir, env, encoding: 'utf8' });
  const staged = run('--staged', '--need-words');
  git('commit', '-q', '-m', message);
  if (then) { put(then); git('commit', '-q', '-m', 'two'); }
  return { dir, env, run, staged, all: run('--need-words') };
}
function want(name, r, code, text) {
  many += 1;
  const said = r.stdout + r.stderr, ok = r.status === code && (!text || said.includes(text)) && !/castle|zorgblatt/i.test(said.replace(/name of .*/g, ''));
  if (!ok) { bad += 1; console.log(`FAIL ${name}: exit ${r.status}, wanted ${code}${text ? ` with "${text}"` : ''}\n${said}`); } else console.log(`ok   ${name}`);
}
const both = (name, files, code, text, o) => { const r = repo(files, o); want(`${name}, before the commit`, r.staged, code, text); want(`${name}, in the history`, r.all, code, text); };

try {
  both('plain text', { 'a.md': `Write to ${at('you', 'example.com')}, or clone ${at('git', 'github.com')}:a/b. picture${at('', '2x.png')}` }, 0);
  both('a mail address', { 'a.md': `x\n${at('jo.doe', 'mail.example-company.com')}` }, 1, 'a.md:2: a mail address');
  both('a folder of a computer', { 'a.mjs': `open('${folder}')` }, 1, 'a folder of somebody');
  both('an access key', { 'a.json': `"${key}"` }, 1, 'an access key');
  both('a private word', { 'a.blood': 'let secret_castle = 1' }, 1, 'line 1 of the list');
  both('a private word in capitals', { 'a.wgsl': '// ZorgBlatt' }, 1, 'line 2 of the list');
  both('a private word as a file name', { 'zorgblatt.md': 'x' }, 1, 'line 2 of the list');
  both('a picture without a licence', { 'a.png': Buffer.from([1, 0, 2]) }, 1, 'tools/files.json');
  both('a picture with one', { 'a.png': Buffer.from([1, 0, 2]), 'tools/files.json': '{"a.png":{"from":"made here","licence":"MIT"}}' }, 0);
  both('a program that calls itself text', { 'a.md': Buffer.from([65, 0, 66]) }, 1, 'not a kind of text file');
  both('a large file', { 'a.txt': 'x'.repeat(1100000) }, 1, 'over 1 MB');
  both('an address of one\'s own', { 'a.md': 'x' }, 1, 'hidden one', { mail: at('jo', 'home.example-company.com') });
  want('a word that a later commit took out', repo({ 'a.md': 'zorgblatt' }, { then: { 'a.md': 'fine' } }).all, 1, 'line 2 of the list');
  want('a file that a later commit took out', repo({ 'a.md': 'x', 'b.md': 'zorgblatt' }, { then: { 'b.md': null } }).all, 1, 'line 2 of the list');
  want('a private word in an old message', repo({ 'a.md': 'x' }, { message: 'for the Secret-Castle' }).all, 1, 'message');
  const r = repo({ 'a.md': 'x' });
  fs.writeFileSync(path.join(r.dir, 'm'), 'about zorgblatt\n# comment'); want('a private word in the next message', r.run('--message', 'm'), 1, 'message');
  fs.writeFileSync(path.join(r.dir, 'm'), 'fine\n# zorgblatt'); want('one in Git\'s comment only', r.run('--message', 'm'), 0);
  fs.mkdirSync(path.join(r.dir, 'out')); want('an empty built folder', r.run('--built', 'out'), 2);
  fs.writeFileSync(path.join(r.dir, 'out/game.wasm'), Buffer.concat([Buffer.from([0, 255]), Buffer.from('zorgblatt')])); want('a private word in a built game', r.run('--built', 'out'), 1, 'line 2 of the list');
  fs.writeFileSync(path.join(r.dir, 'out/game.wasm'), Buffer.from([0, 255, 3])); want('a clean built game', r.run('--built', 'out'), 0);
  const none = { ...r.env, ORC_BLOOD_PRIVATE_WORDS: '', HOME: r.dir };
  want('no list, but it is needed', spawnSync('node', [guard, '--need-words'], { cwd: r.dir, env: none, encoding: 'utf8' }), 2, 'no list');
  want('no list says so', spawnSync('node', [guard], { cwd: r.dir, env: none, encoding: 'utf8' }), 0, 'not checked');
} finally { fs.rmSync(base, { recursive: true, force: true }); }
console.log(bad ? `${bad} of ${many} wrong` : `all ${many} right`);
process.exit(bad ? 1 : 0);
