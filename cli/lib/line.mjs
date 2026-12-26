// One at a time: two Blood runs in one folder cancel each other, and agents call commands side by side. So whoever comes
// waits in line, first come first served. The line is a folder of files, one for each process that waits or works.
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { tell } from './say.mjs';

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };

/** Runs `work` when nobody else works in `folder` any more. `name` is what the others are told. */
export async function inLine(folder, name, work) {
  const line = path.join(folder, '.orc/line'), lock = path.join(line, 'works');
  fs.mkdirSync(line, { recursive: true });
  const mine = `${String(Date.now()).padStart(15, '0')}-${process.pid}`, ticket = path.join(line, mine), me = `${process.pid} ${name}`;
  fs.writeFileSync(ticket, me);
  const leave = () => { fs.rmSync(ticket, { force: true }); if (read(lock) === me) fs.rmSync(lock, { force: true }); };
  const interrupted = () => { leave(); process.exit(130); };
  process.once('exit', leave);
  process.once('SIGINT', interrupted);
  process.once('SIGTERM', interrupted);
  try {
    for (let told = false; ; await wait(150)) {
      const first = fs.readdirSync(line).filter((f) => /^\d+-\d+$/.test(f)).sort().find((f) => {
        if (alive(Number(f.split('-')[1]))) return true;
        fs.rmSync(path.join(line, f), { force: true });
        return false;
      });
      if (first === mine) {
        // `wx` makes the file only if there is none: of two that try, one gets it.
        try { fs.writeFileSync(lock, me, { flag: 'wx' }); break; } catch (e) { if (e.code !== 'EEXIST') throw e; }
        const who = read(lock);
        // Only the first in line comes here, so nobody else clears it away at the same time.
        if (who && !alive(Number(who.split(' ')[0]))) { fs.rmSync(lock, { force: true }); continue; }
      }
      if (!told) { tell(`waiting: ${read(lock)?.split(' ').slice(1).join(' ') || 'another orc command'} works in this folder`); told = true; }
    }
    return await work();
  } finally {
    leave();
    process.off('exit', leave);
    process.off('SIGINT', interrupted);
    process.off('SIGTERM', interrupted);
  }
}
