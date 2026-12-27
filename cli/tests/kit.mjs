// For the tests: a copy of the test game in a folder of its own, and `orc` run in it.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { throwAway } from '../lib/cache.mjs';

const ORC = path.join(import.meta.dirname, '../orc.mjs');
export function game(change = () => {}) {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'orc-game-'));
  fs.cpSync(path.join(import.meta.dirname, 'fixture'), at, { recursive: true });
  const file = (name) => path.join(at, name);
  change({ write: (name, text) => { fs.mkdirSync(path.dirname(file(name)), { recursive: true }); fs.writeFileSync(file(name), text); }, swap: (name, from, to) => { const t = fs.readFileSync(file(name), 'utf8'); if (!t.includes(from)) throw Error(`${name} has no ${from}`); fs.writeFileSync(file(name), t.replace(from, to)); }, remove: (name) => fs.rmSync(file(name)) });
  return {
    at, file,
    read: (name) => fs.readFileSync(file(name)),
    /** { code, json } or { code, text } without --json. */
    orc: (...args) => new Promise((done, fail) => {
      const c = spawn(process.execPath, [ORC, ...args], { cwd: at, stdio: ['ignore', 'pipe', 'pipe'] }), out = [], err = [];
      c.stdout.on('data', (d) => out.push(d));
      c.stderr.on('data', (d) => err.push(d));
      c.on('close', (code) => {
        const text = Buffer.concat(out).toString(), said = Buffer.concat(err).toString();
        if (!args.includes('--json')) return done({ code, text, said });
        try { done({ code, json: JSON.parse(text), said }); } catch { fail(Error(`no JSON from orc ${args.join(' ')}: ${text}\n${said}`)); }
      });
    }),
    end: () => throwAway(at),
  };
}
export const says = (json, where, what) => json.problems.find((p) => (!where || where.test(p.where ?? '')) && what.test(p.what));
