#!/usr/bin/env node
// Keeps private things out of this repo, for good: its history will be public one day.
// Usage: node tools/guard.mjs [--staged | --message FILE | --built FOLDER] [--need-words]
//   nothing         every commit that HEAD can reach: addresses, messages, names and contents of all files ever in it
//   --staged        what the next commit takes in, and whose address it carries (.githooks/pre-commit)
//   --message FILE  a commit's message (.githooks/commit-msg)
//   --built FOLDER  a finished game: every file, compiled ones too
//   --need-words    fail when the list of private words is missing, instead of saying that it wasn't checked
// The list, one word or phrase a line, comes from ORC_BLOOD_PRIVATE_WORDS or ~/.config/orc-blood/private-words.txt.
// It is never in the repo, and a finding says only which line of it was met.
// Exit code: 0 clean, 1 something found, 2 it couldn't look.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2), has = (n) => args.includes(n), after = (n) => args[args.indexOf(n) + 1];
const MOST = 1024 * 1024;
const TEXT = new Set(['.blood', '.wgsl', '.mjs', '.js', '.c', '.h', '.sh', '.md', '.json', '.html', '.css', '.txt', '.yml', '.yaml', '.lock', '.toml']);
const BARE = new Set(['LICENSE-MIT', 'LICENSE-APACHE', '.gitignore', '.gitattributes', 'pre-commit', 'commit-msg']);
const HIDDEN = /^(\d+\+)?[A-Za-z0-9-]+(\[bot\])?@users\.noreply\.github\.com$|^noreply@github\.com$/;
const FINE = /@(users\.noreply\.github\.com|example\.(com|org|net|invalid))$|^(noreply|git)@github\.com$/i;
// Every repeat has an upper limit: without one a long line of letters takes hours.
const PATTERNS = [
  ['a folder of somebody\'s computer', /(?:\/Users\/|\/home\/|[A-Za-z]:\\+Users\\+)[A-Za-z0-9._-]{1,64}/g],
  ['a mail address', /[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,8}[A-Za-z]{2,24}/g, (m) => FINE.test(m) || /\.(png|jpe?g|webp|svg|js|mjs|css|json)$/i.test(m)],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
  ['an access key', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|sk[-_][A-Za-z0-9_-]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AIza[A-Za-z0-9_-]{30,})/g],
];

const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] });
const lines = (b) => b.toString('utf8').split('\n').filter(Boolean);
const found = new Set(), notChecked = [];
const say = (where, what, todo) => found.add(`${where}: ${what}. ${todo}`);

const home = path.join(os.homedir(), '.config/orc-blood/private-words.txt');
const list = process.env.ORC_BLOOD_PRIVATE_WORDS || (fs.existsSync(home) ? fs.readFileSync(home, 'utf8') : '');
// A space in the list also stands for a hyphen, an underscore or nothing. Capitals don't matter.
const words = list.split('\n').map((w, i) => [i + 1, w.trim()]).filter(([, w]) => w && !w.startsWith('#'))
  .map(([n, w]) => [n, new RegExp(w.split(/[\s_-]+/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s_-]*'), 'i')]);
if (!words.length) {
  if (has('--need-words')) { console.error('guard: no list of private words. Put it into ~/.config/orc-blood/private-words.txt, one word or phrase a line, or into ORC_BLOOD_PRIVATE_WORDS.'); process.exit(2); }
  notChecked.push('private words (there is no list here)');
}

function look(where, text) {
  const place = (i) => `${where}:${text.slice(0, i).split('\n').length}`;
  for (const [what, re, fine] of PATTERNS) for (const m of text.matchAll(re)) if (!fine?.(m[0])) say(place(m.index), what, 'Take it out, or write a made-up one (example.com)');
  for (const [n, re] of words) { const m = re.exec(text); if (m) say(place(m.index), `private word, line ${n} of the list`, 'Say it another way'); }
}
function file(name, bytes, known, where = name) {
  look(`name of ${where}`, name);
  look(where, bytes.toString('latin1'));
  const text = (TEXT.has(path.extname(name)) || BARE.has(path.basename(name))) && !bytes.includes(0);
  const entry = known[name];
  if (!text && !(entry?.from && entry?.licence)) say(where, 'not a kind of text file we know', 'Give it a line in tools/files.json: { "path": { "from": "...", "licence": "..." } }');
  if (bytes.length > MOST && !entry?.large) say(where, `${(bytes.length / MOST).toFixed(1)} MB, over 1 MB`, 'Make it smaller, or add "large": "why" to its line in tools/files.json');
}
const knownIn = (bytes) => { try { return JSON.parse(bytes); } catch { say('tools/files.json', 'can\'t be read as JSON', 'Mend it'); return {}; } };
const address = (where, mail) => { if (!HIDDEN.test(mail)) say(where, 'an address that isn\'t GitHub\'s hidden one', 'git config user.email NUMBER+NAME@users.noreply.github.com, then commit again'); };

let what;
if (has('--message')) {
  // Git's own comment lines don't become part of the message.
  look('message', fs.readFileSync(after('--message'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).join('\n'));
  what = 'the message';
} else if (has('--built')) {
  const folder = path.resolve(after('--built'));
  const all = fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => !e.isDirectory()).map((e) => path.join(e.parentPath, e.name));
  if (!all.length) { console.error('guard: that folder is empty'); process.exit(2); }
  for (const f of all) { const name = path.relative(folder, f); look(`name of ${name}`, name); look(name, fs.readFileSync(f).toString('latin1')); }
  what = `${all.length} built files`;
} else if (has('--staged')) {
  const names = git('diff', '--cached', '--name-only', '--no-renames', '--diff-filter=d', '-z').toString().split('\0').filter(Boolean);
  let known = {};
  try { known = knownIn(git('show', ':tools/files.json')); } catch { /* there is none yet */ }
  for (const n of names) file(n, git('show', `:${n}`), known);
  for (const who of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT']) address(who, /<(.*)>/.exec(git('var', who).toString())?.[1] ?? '');
  what = `${names.length} files for the next commit`;
} else {
  if (git('rev-parse', '--is-shallow-repository').toString().trim() === 'true') { console.error('guard: only part of the history is here. Fetch it whole: git fetch --unshallow'); process.exit(2); }
  const commits = lines(git('rev-list', 'HEAD')), seen = new Map();
  for (const c of commits) {
    const [author, committer, ...message] = git('show', '-s', '--format=%ae%n%ce%n%an%n%cn%n%B', c).toString().split('\n');
    address(`${c.slice(0, 8)} author`, author); address(`${c.slice(0, 8)} committer`, committer);
    look(`${c.slice(0, 8)} message`, message.join('\n'));
    for (const l of git('ls-tree', '-r', '-z', c).toString().split('\0').filter(Boolean)) {
      const [, kind, blob, name] = /^\d+ (\w+) (\w+)\t([\s\S]*)$/.exec(l);
      const id = `${blob} ${name}`;
      if (kind !== 'blob') say(`${c.slice(0, 8)} ${name}`, 'another repo inside this one', 'Bring it in as a package');
      else if (!seen.has(id)) seen.set(id, [c, name, blob]);
    }
  }
  const lists = new Map();
  for (const [c, name, blob] of seen.values()) {
    if (!lists.has(c)) { let k = {}; try { k = knownIn(git('show', `${c}:tools/files.json`)); } catch { /* none in that commit */ } lists.set(c, k); }
    file(name, git('cat-file', 'blob', blob), lists.get(c), `${c.slice(0, 8)} ${name}`);
  }
  what = `${commits.length} commits, ${seen.size} files`;
}

for (const f of found) console.error(`FAIL ${f}`);
for (const n of notChecked) console.log(`not checked: ${n}`);
if (found.size) { console.error(`guard: ${found.size} found in ${what}`); process.exit(1); }
console.log(`guard: ${what}, nothing private found`);
