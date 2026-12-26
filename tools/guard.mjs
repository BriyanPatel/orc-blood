#!/usr/bin/env node
// Keeps private things out of this repo, for good: its history will be public one day.
// Usage: node tools/guard.mjs [--staged | --message FILE | --push | --built FOLDER] [--need-words]
//   nothing         everything Git would show: all branches and tags, every commit, every file that was ever in one
//   --staged        what the next commit takes in, and who makes it (.githooks/pre-commit, pre-merge-commit)
//   --message FILE  a commit's message (.githooks/commit-msg)
//   --push          as nothing, and also what Git says on standard input that it is about to push (.githooks/pre-push)
//   --built FOLDER  a finished game: every file, compiled and compressed ones too
//   --need-words    fail when the list of private words is missing, instead of saying that it wasn't checked
// The list, one word or phrase a line, comes from ORC_BLOOD_PRIVATE_WORDS or ~/.config/orc-blood/private-words.txt.
// It is never in the repo, and a finding says only which line of it was met.
// It can't see what is drawn in a picture, spoken in a sound, encrypted, or written in base64. A person or an agent looks.
// Exit code: 0 clean, 1 something found, 2 it couldn't look.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const args = process.argv.slice(2), has = (n) => args.includes(n), after = (n) => args[args.indexOf(n) + 1];
const stop = (why) => { console.error(`guard: ${why}`); process.exit(2); };
const MB = 1024 * 1024, UNPACKED = 256 * MB;
const TEXT = new Set(['.blood', '.wgsl', '.mjs', '.js', '.c', '.h', '.sh', '.md', '.json', '.html', '.css', '.txt', '.yml', '.yaml', '.lock', '.toml']);
const BARE = new Set(['LICENSE-MIT', 'LICENSE-APACHE', '.gitignore', '.gitattributes', '.githooks/pre-commit', '.githooks/pre-merge-commit', '.githooks/commit-msg', '.githooks/pre-push']);
const NOTICES = 'THIRD-PARTY-NOTICES.md', LIST = 'tools/files.json';
// What may lie here beside our own work. Another one: OrcDev or a lawyer first, then a line here.
const LICENCES = new Set(['MIT OR Apache-2.0', 'MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'BSL-1.0', 'Zlib', 'ISC', 'CC0-1.0', 'OFL-1.1']);
const HIDDEN = /^(\d+\+)?[A-Za-z0-9-]+(\[bot\])?@users\.noreply\.github\.com$|^noreply@github\.com$/;
const FINE = /@(users\.noreply\.github\.com|example\.(com|org|net|invalid))$|^(noreply|git)@github\.com$|@\dx\.(png|jpe?g|webp)$/i;
// Every repeat has an upper limit: without one a long line of letters takes hours.
const FOLDER = 'a folder of somebody\'s computer', KEY = 'an access key', MAIL = 'a mail address';
const PATTERNS = [
  [FOLDER, /\/(?:Users|home)[/\\]{1,4}[\p{L}\p{N}._-]{1,64}/gu],
  [FOLDER, /(?<![\p{L}\p{N}_.-])\/(?:users|home)[/\\]{1,4}[\p{L}\p{N}._-]{1,64}/giu],
  [FOLDER, /(?<![A-Za-z])[a-z]:[/\\]{1,4}users[/\\]{1,4}[\p{L}\p{N}._-]{1,64}/giu],
  [MAIL, /[\p{L}\p{N}._%+-]{1,64}@(?:[\p{L}\p{N}-]{1,63}\.){1,8}\p{L}{2,24}/gu, (m) => FINE.test(m)],
  ['a private key', /-----BEGIN [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----/g],
  [KEY, /gh[pousr]_[A-Za-z0-9]{20,255}|github_pat_[A-Za-z0-9_]{20,255}|npm_[A-Za-z0-9]{36}|glpat-[A-Za-z0-9_-]{20,64}|xox[abeoprs]-[A-Za-z0-9-]{10,255}|AIza[A-Za-z0-9_-]{30,64}/g],
  [KEY, /(?<![A-Za-z0-9])(?:(?:AKIA|ASIA)[0-9A-Z]{16}|sk[-_][A-Za-z0-9_-]{20,255})/g],
];
const FOREIGN = /\b(?:A|L)?GPL(?:[-v ]{0,2}\d)|GNU (?:Affero |Lesser )?General Public|CC[- ]BY[- ]NC|All rights reserved/i;

const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] });
const maybe = (...a) => { try { return git(...a); } catch { return null; } };
const same = (s) => s.normalize('NFC');
const found = new Set(), notChecked = [];

const home = path.join(os.homedir(), '.config/orc-blood/private-words.txt');
const list = same(process.env.ORC_BLOOD_PRIVATE_WORDS || (fs.existsSync(home) ? fs.readFileSync(home, 'utf8') : ''));
// Between the parts of a phrase may be a space, a hyphen, an underscore, a dot, a slash or nothing. Capitals don't
// matter, except in a word under five letters: that one has to stand alone and be written the same.
const GAP = '[\\s_./\\\\-]{0,4}';
const words = list.split(/\r?\n/).map((w, i) => [i + 1, w.trim()]).filter(([, w]) => w && !w.startsWith('#')).map(([n, w]) => {
  const parts = w.split(/[\s_-]+/).filter(Boolean).map((p) => p.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join(GAP);
  return [n, w.length < 5 ? new RegExp(`(?<![\\p{L}\\p{N}])${parts}(?![\\p{L}\\p{N}])`, 'gu') : new RegExp(parts, 'giu')];
});
if (!words.length) {
  if (has('--need-words')) stop('no list of private words. Put it into ~/.config/orc-blood/private-words.txt, one word or phrase a line, or into ORC_BLOOD_PRIVATE_WORDS.');
  notChecked.push('private words (there is no list here)');
}

// Where something is, without saying it: a file's name may be what is private.
function covered(s) {
  let out = same(s);
  for (const [, re] of words) out = out.replace(re, '[...]');
  for (const [, re, fine] of PATTERNS) out = out.replace(re, (m) => (fine?.(m) ? m : '[...]'));
  return out.replace(/\p{Cc}/gu, '?');
}
const say = (where, what, todo) => found.add(`${covered(where)}: ${what}. ${todo}`);

function look(where, given, isText = true) {
  const text = same(given), place = (i) => (isText ? `${where}:${text.slice(0, i).split('\n').length}` : where);
  for (const [what, re, fine] of PATTERNS) for (const m of text.matchAll(re)) if (!fine?.(m[0])) say(place(m.index), what, 'Take it out, or write a made-up one (example.com)');
  for (const [n, re] of words) for (const m of text.matchAll(re)) { say(place(m.index), `private word, line ${n} of the list`, 'Say it another way'); break; }
}
// Readable pieces only: between them random bytes would look like short words.
const pieces = (s) => (s.match(/[\p{L}\p{M}\p{N}\p{P}\p{S} ]{4,}/gu) ?? []).join('\n');
function lookIn(where, bytes, isText, deep = 0) {
  if (isText) {
    look(where, bytes.toString('utf8'));
    if (bytes.toString('utf8').includes('\ufffd')) look(where, bytes.toString('latin1'));
  } else {
    look(where, pieces(bytes.toString('utf8')), false);
    // Two bytes a letter, either half first, beginning at an even or an odd place.
    for (const from of [0, 1]) {
      const half = Buffer.from(bytes.subarray(from, from + (bytes.length - from & ~1)));
      look(where, pieces(half.toString('utf16le')), false);
      look(where, pieces(half.swap16().toString('utf16le')), false);
    }
  }
  const starts = (...b) => b.every((x, i) => bytes[i] === x);
  const open = (name, make) => {
    if (deep > 3) return say(where, 'packed more than three times', 'Bring it unpacked');
    let inside;
    try { inside = make(); } catch { return say(where, `${name} that can't be opened`, 'Bring it unpacked'); }
    lookIn(`${where} (unpacked)`, inside, false, deep + 1);
  };
  const most = { maxOutputLength: UNPACKED };
  if (starts(0x1f, 0x8b)) open('something packed with gzip', () => zlib.gunzipSync(bytes, most));
  if (/\.br$/i.test(where)) open('something packed with Brotli', () => zlib.brotliDecompressSync(bytes, most));
  if (starts(0x50, 0x4b, 3, 4) || starts(0x37, 0x7a, 0xbc, 0xaf) || starts(0x28, 0xb5, 0x2f, 0xfd) || starts(0xfd, 0x37, 0x7a, 0x58, 0x5a) || starts(0x42, 0x5a, 0x68)) say(where, 'an archive the guard can\'t open', 'Bring what is in it');
  if (starts(0x89, 0x50, 0x4e, 0x47)) for (let at = 8; at + 12 <= bytes.length;) {
    const long = bytes.readUInt32BE(at), kind = bytes.toString('latin1', at + 4, at + 8), data = bytes.subarray(at + 8, at + 8 + long);
    // Words in a picture's file: `name 0 method data`, or `name 0 packed? 0 language 0 name 0 data`.
    const zero = data.indexOf(0);
    if (kind === 'zTXt') open('words in a picture', () => zlib.inflateSync(data.subarray(zero + 2), most));
    if (kind === 'iTXt' && data[zero + 1] === 1) open('words in a picture', () => zlib.inflateSync(data.subarray(data.indexOf(0, data.indexOf(0, zero + 3) + 1) + 1), most));
    at += 12 + long;
  }
}

const isText = (name, bytes) => (TEXT.has(path.extname(name)) || BARE.has(name)) && !bytes.includes(0);
// `tree`: the list and the notices that go with this file.
function kind(name, mode, tree, where, bytes) {
  if (mode === '160000') { say(where, 'another repo inside this one', 'Bring it in as a package'); return false; }
  if (mode !== '100644' && mode !== '100755') { say(where, 'a link', 'Put the file itself here'); return false; }
  const entry = tree.known[name];
  if (bytes ? !isText(name, bytes) : !(TEXT.has(path.extname(name)) || BARE.has(name))) {
    if (typeof entry?.from !== 'string' || !entry.from.trim() || !entry.licence) say(where, 'not a kind of text file we know', `Give it a line in ${LIST}: { "path": { "from": "made here", "licence": "MIT OR Apache-2.0" } }`);
    else if (!LICENCES.has(entry.licence)) say(where, 'a licence that isn\'t on our list', 'Leave the file out, or ask first and then add the licence to LICENCES in tools/guard.mjs');
    else if (entry.from.trim() !== 'made here' && !tree.notices.includes(name)) say(where, `made by others, but its path isn't in ${NOTICES}`, 'Add it there with its notice');
  }
  return true;
}
function file(name, bytes, mode, tree, where = name) {
  look(`name of ${where}`, name, false);
  if (!kind(name, mode, tree, where, bytes)) return;
  const text = isText(name, bytes), entry = tree.known[name];
  lookIn(where, bytes, text);
  if (text && !entry?.mentions && name !== 'tools/guard.mjs' && name !== 'tools/guard-test.mjs') { const m = FOREIGN.exec(bytes.toString('utf8')); if (m) say(where, 'speaks of a licence we can\'t take', `Leave it out. If it only talks about it, add "mentions": "why" to its line in ${LIST}`); }
  if (bytes.length > MB && !entry?.large) say(where, `${(bytes.length / MB).toFixed(1)} MB, over 1 MB`, `Make it smaller, or add "large": "why" to its line in ${LIST}`);
}
function treeOf(at) {       // '' is what is staged
  const bytes = maybe('show', `${at}:${LIST}`);
  let known = {};
  if (bytes) try { known = JSON.parse(bytes); } catch { say(`${at.slice(0, 8)} ${LIST}`, 'can\'t be read as JSON', 'Mend it'); }
  return { known: known && typeof known === 'object' ? known : {}, notices: (maybe('show', `${at}:${NOTICES}`) ?? '').toString() };
}
const address = (where, mail) => { if (!HIDDEN.test(mail)) say(where, 'an address that isn\'t GitHub\'s hidden one', 'git config user.email NUMBER+NAME@users.noreply.github.com, then make it again'); };
const mailOf = (line) => /<([^>]*)>/.exec(line)?.[1] ?? '';

let what;
if (has('--message')) {
  // Whole: `git commit -m` keeps lines that begin with #.
  lookIn('message', fs.readFileSync(after('--message')), true);
  what = 'the message';
} else if (has('--built')) {
  if (!after('--built') || !fs.existsSync(after('--built'))) stop('there is no such folder');
  const folder = path.resolve(after('--built'));
  const all = fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => !e.isDirectory());
  if (!all.length) stop('that folder is empty');
  for (const e of all) {
    const f = path.join(e.parentPath, e.name), name = path.relative(folder, f);
    look(`name of ${name}`, name, false);
    if (!e.isFile()) { say(name, 'a link, or no file at all', 'Put the file itself here'); continue; }
    const bytes = fs.readFileSync(f);
    lookIn(name, bytes, isText(name, bytes));
  }
  what = `${all.length} built files`;
} else if (has('--staged')) {
  const tree = treeOf(''), changed = new Set(git('diff', '--cached', '--name-only', '--no-renames', '--diff-filter=d', '-z').toString().split('\0').filter(Boolean));
  // All that is there and not only what changes: a file may lose its line in the list.
  for (const l of git('ls-files', '-s', '-z', '--full-name', ':/').toString().split('\0').filter(Boolean)) {
    const [, mode, blob, name] = /^(\d+) (\w+) \d\t([\s\S]*)$/.exec(l);
    if (changed.has(name) && mode !== '160000') file(name, git('cat-file', 'blob', blob), mode, tree); else kind(name, mode, tree, name);
  }
  for (const who of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT']) { const line = git('var', who).toString(); address(who, mailOf(line)); look(who, line, false); }
  what = `${changed.size} files for the next commit`;
} else {
  if (git('rev-parse', '--is-shallow-repository').toString().trim() === 'true') stop('only part of the history is here. Fetch it whole: git fetch --unshallow');
  const more = [];
  if (has('--push')) for (const l of fs.readFileSync(0, 'utf8').split('\n').filter(Boolean)) {
    const [, local, remote] = l.split(' ');
    look('the name it gets there', remote, false);
    if (!/^0+$/.test(local)) more.push(local);
  }
  const tags = [];
  for (const l of git('for-each-ref', '--format=%(objecttype) %(objectname) %(refname)').toString().split('\n').filter(Boolean)) {
    const [, type, id, name] = /^(\w+) (\w+) (.*)$/.exec(l);
    if (name === 'refs/stash') continue;      // never leaves this computer
    look('name of a branch or tag', name, false);
    if (name.startsWith('refs/notes/')) say(name, 'Git notes', 'Write it into the message or a file, then: git update-ref -d refs/notes/NAME');
    if (type === 'tag') tags.push(id);
    else if (type !== 'commit') say(name, 'points at no commit', 'Delete it');
  }
  for (const id of more) if (git('cat-file', '-t', id).toString().trim() === 'tag') tags.push(id);
  for (let i = 0; i < tags.length; i++) {
    const raw = git('cat-file', 'tag', tags[i]), where = `tag ${tags[i].slice(0, 8)}`;
    lookIn(where, raw, true);
    address(where, mailOf(/^tagger .*$/m.exec(raw.toString())?.[0] ?? ''));
    const next = /^object (\w+)\ntype (\w+)$/m.exec(raw.toString());
    if (next?.[2] === 'tag' && !tags.includes(next[1])) tags.push(next[1]);
    if (next && !['tag', 'commit'].includes(next[2])) say(where, 'points at no commit', 'Delete it');
  }
  const head = maybe('rev-parse', '-q', '--verify', 'HEAD') ? ['HEAD'] : [];
  const commits = git('rev-list', '--exclude=refs/stash', '--exclude=refs/notes/*', '--all', ...head, ...more).toString().split('\n').filter(Boolean), seen = new Map();
  for (const c of commits) {
    // As Git keeps it: also a merged tag's words and the names of the authors.
    const raw = git('cat-file', 'commit', c), where = `${c.slice(0, 8)} itself`, top = raw.toString().split('\n\n')[0];
    lookIn(where, raw, true);
    for (const who of ['author', 'committer']) address(`${c.slice(0, 8)} ${who}`, mailOf(new RegExp(`^${who} .*$`, 'm').exec(top)?.[0] ?? ''));
    for (const l of git('ls-tree', '-r', '-z', '--full-tree', c).toString().split('\0').filter(Boolean)) {
      const [, mode, blob, name] = /^(\d+) \w+ (\w+)\t([\s\S]*)$/.exec(l), id = `${mode} ${blob} ${name}`;
      if (!seen.has(id)) seen.set(id, [c, name, blob, mode]);
    }
  }
  const trees = new Map();
  for (const [c, name, blob, mode] of seen.values()) {
    if (!trees.has(c)) trees.set(c, treeOf(c));
    file(name, mode === '160000' ? Buffer.alloc(0) : git('cat-file', 'blob', blob), mode, trees.get(c), `${c.slice(0, 8)} ${name}`);
  }
  what = `${commits.length} commits, ${seen.size} files, ${tags.length} signed or described tags`;
}

for (const f of found) console.error(`FAIL ${f}`);
for (const n of notChecked) console.log(`not checked: ${n}`);
if (found.size) { console.error(`guard: ${found.size} found in ${what}`); process.exit(1); }
console.log(`guard: ${what}, nothing private found`);
