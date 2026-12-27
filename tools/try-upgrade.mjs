#!/usr/bin/env node
// Whether games of an older engine get to this one: makes each starter with the engine of a commit or tag, by that one's
// own orc, and brings it here with `orc upgrade --yes`.
// Usage: node tools/try-upgrade.mjs COMMIT [STARTER...]     needs the tools of `orc doctor --install`
// Exit code: 0 all of them pass here, 1 not, 2 nothing was tried.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { throwAway } from '../cli/lib/cache.mjs';

const root = path.join(import.meta.dirname, '..'), [from, ...only] = process.argv.slice(2);
const stop = (why) => { console.error(`try-upgrade: ${why}`); process.exit(2); };
if (!from) stop('say from which commit or tag: node tools/try-upgrade.mjs COMMIT [STARTER...]');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'orc-upgrade-')), old = path.join(work, 'engine');
process.on('exit', () => throwAway(work));
const run = (cwd, orc, ...args) => spawnSync(process.execPath, [path.join(orc, 'cli/orc.mjs'), ...args], { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
// A clone, so that the older orc finds its commit.
try { execFileSync('git', ['clone', '-q', '--no-checkout', root, old]); execFileSync('git', ['-C', old, 'checkout', '-q', '--detach', execFileSync('git', ['-C', root, 'rev-parse', `${from}^{commit}`], { encoding: 'utf8' }).trim()]); } catch { stop(`there is no commit ${from} here`); }
const starters = fs.readdirSync(path.join(old, 'starters')).filter((s) => fs.existsSync(path.join(old, 'starters', s, 'game/package.blood')) && (!only.length || only.includes(s)));
if (!starters.length) stop(`${from} has no such starter`);
let bad = 0;
for (const s of starters) {
  const made = run(work, old, 'new', s, '--from', s), at = path.join(work, s);
  if (made.status !== 0) stop(`the older orc can't make ${s}: ${made.stdout}${made.stderr}`);
  const r = run(at, root, 'upgrade', '--yes', '--json');
  let j = {};
  try { j = JSON.parse(r.stdout); } catch { j = { problems: [{ what: `${r.stdout}${r.stderr}`.slice(-2000), fix: 'It should have answered.' }] }; }
  const ok = r.status === 0;
  if (!ok) bad += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${s}: ${j.from ?? 'before 0.1.0'} (${from}) to ${j.to}${ok ? `, ${j.checks?.length} checks` : ''}`);
  for (const p of j.problems ?? []) console.log(`     ${p.where ?? ''} ${p.what}\n     Do: ${p.fix}`);
}
process.exitCode = bad ? 1 : 0;
