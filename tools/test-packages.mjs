#!/usr/bin/env node
// Runs the unit tests of the engine's own packages, with the pinned compiler that `orc doctor --install` brings.
// Usage: node tools/test-packages.mjs [NAME...]      kit, plain, model, ...; without names every package of the workspace
// They run as programs of this computer, so they need its own clang, 16 or newer. Exit code: 0 all right, 1 not, 2 nothing was tested.
import fs from 'node:fs';
import path from 'node:path';
import { inLine } from '../cli/lib/line.mjs';
import { runBlood, systemClang } from '../cli/lib/tools.mjs';

const root = path.join(import.meta.dirname, '..');
const stop = (what, fix) => { console.error(`test-packages: ${what}. ${fix}`); process.exit(2); };
if (systemClang() < 16) stop('this computer has no clang 16 or newer', 'Install it; `orc doctor` names the command for this computer');
try {
  const code = await inLine(root, 'test-packages', async () => {
    if (fs.existsSync(path.join(root, 'package.lock'))) {
      const got = await runBlood(['pkg', 'fetch'], { cwd: root });
      if (got.code !== 0) stop('what package.lock names can\'t be fetched', got.err.trim() || got.out.trim());
    }
    let worst = 0;
    for (const name of process.argv.length > 2 ? process.argv.slice(2) : [null]) {
      const r = await runBlood(['test', ...(name ? [name] : [])], { cwd: root });
      process.stdout.write(r.out);
      process.stderr.write(r.err);
      if (r.code !== 0) worst = 1;
    }
    return worst;
  });
  process.exitCode = code;
} catch (e) { if (e.name !== 'Stopped') throw e; stop(e.message, e.fix); }
