// The parts under every command: options, the line, answers and exit codes. Needs no tools; takes a second.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { options } from '../lib/say.mjs';

const CLI = path.join(import.meta.dirname, '..'), ORC = path.join(CLI, 'orc.mjs');
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'orc-test-'));
const orc = (args, more = {}) => spawnSync(process.execPath, [ORC, ...args], { encoding: 'utf8', ...more });

test('options: values, switches, minus signs, and a hint for a wrong one', () => {
  const o = options(['a', '--from', '-3,2,5', '--film', '--at=60', 'b'], { from: true, film: false, at: true });
  assert.deepEqual(o, { named: { from: '-3,2,5', film: true, at: '60' }, plain: ['a', 'b'] });
  assert.throws(() => options(['--fro', '1'], { from: true }), (e) => e.name === 'Stopped' && /--from/.test(e.fix));
  assert.throws(() => options(['--from'], { from: true }), /needs a value/);
  assert.throws(() => options(['--from', '--film'], { from: true, film: false }), /needs a value/);
  assert.throws(() => options(['--film=yes'], { film: false }), /takes no value/);
});

test('an unknown command counts for nothing: exit code 2, as text and as JSON', () => {
  const a = orc(['dance']), b = orc(['dance', '--json']);
  assert.equal(a.status, 2);
  assert.match(a.stdout, /Do: It is one of: doctor/);
  assert.equal(b.status, 2);
  const j = JSON.parse(b.stdout);
  assert.equal(j.verdict, 'void');
  assert.equal(j.exit, 2);
});

test('doctor without any tools: fail, exit code 1, and each missing thing with the command that brings it', () => {
  const home = temp(), r = orc(['doctor', '--json'], { env: { ...process.env, ORC_HOME: home, PLAYWRIGHT_BROWSERS_PATH: home } }), j = JSON.parse(r.stdout);
  assert.equal(r.status, 1);
  assert.equal(j.verdict, 'fail');
  for (const name of ['blood', 'llvm', 'draws']) assert.match(j.problems.find((p) => p.where === name).fix, /orc doctor --install/);
  assert.ok(!j.checks.some((c) => c.name === 'builds'), 'it can\'t have built anything');
  fs.rmSync(home, { recursive: true });
});

const waiter = `import { inLine } from ${JSON.stringify(path.join(CLI, 'lib/line.mjs'))}; import fs from 'node:fs'; import { setTimeout as wait } from 'node:timers/promises';
const [, folder, name, ms] = process.argv; await inLine(folder, name, async () => { fs.appendFileSync(folder + '/log', '(' ); await wait(+ms); fs.appendFileSync(folder + '/log', ')'); });`;
const run = (folder, name, ms) => { const c = spawn(process.execPath, ['--input-type=module', '-e', waiter, folder, name, String(ms)], { stdio: ['ignore', 'ignore', 'pipe'] }); c.err = ''; c.stderr.on('data', (d) => { c.err += d; }); c.over = new Promise((r) => c.on('close', r)); return c; };

test('the line: many at once, one at a time', async () => {
  const folder = temp(), all = Array.from({ length: 6 }, (_, i) => run(folder, `job ${i}`, 60));
  assert.deepEqual(await Promise.all(all.map((c) => c.over)), [0, 0, 0, 0, 0, 0]);
  assert.equal(fs.readFileSync(path.join(folder, 'log'), 'utf8'), '()()()()()()');
  assert.ok(all.some((c) => /waiting: job \d works/.test(c.err)));
  assert.deepEqual(fs.readdirSync(path.join(folder, '.orc/line')), []);
  fs.rmSync(folder, { recursive: true });
});

test('the line: who was killed at work holds nobody up', async () => {
  const folder = temp(), first = run(folder, 'first', 60000);
  while (!fs.existsSync(path.join(folder, 'log'))) await new Promise((r) => { setTimeout(r, 20); });
  first.kill('SIGKILL');
  await first.over;
  assert.equal(await run(folder, 'second', 10).over, 0);
  assert.equal(fs.readFileSync(path.join(folder, 'log'), 'utf8'), '(()');
  fs.rmSync(folder, { recursive: true });
});
