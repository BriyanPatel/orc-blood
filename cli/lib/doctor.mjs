// orc doctor: what is missing on this computer, and the command that brings it. It doesn't only look whether things lie
// there: it builds a small program, runs it, and draws a picture.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { CLI, launch, playwright } from './browser.mjs';
import { inLine } from './line.mjs';
import { options, stopped, tell } from './say.mjs';
import { BLOOD, HOME, PARTS, bring, pins, runBlood, systemClang, systemName, there } from './tools.mjs';

export const help = `orc doctor [--install] [--json]
  What is missing on this computer. --install brings everything that orc can bring by itself:
  Blood, clang and the linker into one folder of your own, Playwright and its browser. Nothing else changes.`;

const PROOF = {
  'workspace.blood': `Workspace { toolchain: "${BLOOD}", members: ["proof"] }\n`,
  'proof/package.blood': 'Package { name: "proof", caps: [], ffi: Ffi { symbols: ["proof_*"] } }\n',
  'proof/proof.blood': 'namespace proof\n@export("proof_sum")\npub fn c_sum(n: u32) -> u32 {\n    let sum = 0u32\n    for i in 0..n { sum += i }\n    sum\n}\n',
};
async function builds() {
  const at = path.join(HOME, 'proof');
  for (const [name, text] of Object.entries(PROOF)) { fs.mkdirSync(path.dirname(path.join(at, name)), { recursive: true }); fs.writeFileSync(path.join(at, name), text); }
  return inLine(at, 'orc doctor', async () => {
    const file = path.join(at, 'proof.wasm');
    fs.rmSync(file, { force: true });
    const r = await runBlood(['build', 'proof', '--release', '--emit', 'cdylib', '--target', 'wasm32-unknown-unknown', '-o', file], { cwd: at, wasm: true });
    if (r.code !== 0) throw stopped(`Blood can't build a small program: ${(r.err || r.out).trim().split('\n').slice(-3).join(' ')}`, `Delete ${HOME} and run: orc doctor --install`);
    const { exports } = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(file)), {});
    if (exports.proof_sum(5) !== 10) throw stopped('a small program was built and counts wrong', 'This must not happen. Please report it with the output of: orc doctor --json');
    return 'built a small program for the browser and ran it';
  });
}
async function draws() {
  const browser = await launch();
  // WebGPU is there only for pages from this computer or with https.
  const server = http.createServer((_, a) => a.setHeader('content-type', 'text/html').end('<!doctype html>')).listen(0, '127.0.0.1');
  try {
    await new Promise((r) => { server.once('listening', r); if (server.listening) r(); });
    const page = await browser.newPage({ viewport: { width: 64, height: 64 } });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    // On a canvas, and read from a picture of the page: that is the whole way of orc see.
    const why = await page.evaluate(async () => {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter) return 'the browser has no WebGPU';
      const device = await adapter.requestDevice(), canvas = document.body.appendChild(document.createElement('canvas')), context = canvas.getContext('webgpu');
      canvas.style = 'position: fixed; inset: 0; width: 100%; height: 100%';
      context.configure({ device, format: navigator.gpu.getPreferredCanvasFormat() });
      const e = device.createCommandEncoder();
      e.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [1, 0, 0, 1] }] }).end();
      device.queue.submit([e.finish()]);
      return device.queue.onSubmittedWorkDone().then(() => null, (x) => `the browser's graphics process stopped: ${x.message}`);
    });
    if (why) throw stopped(why, 'Run: orc doctor --install, which brings the browser that orc was tested with');
    const png = (await page.screenshot()).toString('base64');
    const got = await page.evaluate(async (b64) => {
      const c = new OffscreenCanvas(64, 64).getContext('2d');
      c.drawImage(await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))])), 0, 0);
      return [...c.getImageData(32, 32, 1, 1).data];
    }, png);
    if (String(got) !== '255,0,0,255') throw stopped(`the browser drew red, and the picture shows ${got}`, 'Please report it with the output of: orc doctor --json');
    return `drew a picture without a graphics card (Chromium ${browser.version()})`;
  } finally { server.close(); await browser.close(); }
}

const run = (program, args) => {
  const r = spawnSync(program, args, { stdio: ['ignore', 2, 2] });      // what it says goes to standard error: --json stays clean
  if (r.status !== 0) throw stopped(`${path.basename(program)} ${args[0]} didn't work${r.error ? `: ${r.error.message}` : ''}`, 'Its own message is above.');
};
async function install() {
  // Side by side: they are different files from different places.
  const parts = Object.keys(PARTS).filter((p) => !there(p)).map((p) => bring(p, tell));
  const all = await Promise.allSettled(parts);
  if (!await playwright().catch(() => null)) { tell('fetching Playwright'); run('npm', ['ci', '--prefix', CLI, '--no-audit', '--no-fund']); }
  const browser = await launch().catch(() => null);
  if (browser) await browser.close(); else { tell('fetching the browser'); run(path.join(CLI, 'node_modules/.bin/playwright-core'), ['install', 'chromium-headless-shell']); }
  const bad = all.find((r) => r.status === 'rejected');
  if (bad) throw bad.reason;
}

export async function doctor(argv) {
  const { named, plain } = options(argv, { install: false });
  if (plain.length) throw stopped(`doctor takes no "${plain[0]}"`, 'Run: orc doctor');
  const checks = [], problems = [];
  const add = (name, ok, what, fix, needed = true) => {
    checks.push({ name, ok, needed, what });
    if (!ok && needed) problems.push({ where: name, what, fix });
  };
  if (!pins) {
    add('system', false, `orc has no pinned tools for ${systemName}`, 'Use Linux on x86-64 or a Mac with Apple silicon.');
    return { verdict: 'fail', checks, problems, lines: [] };
  }
  add('system', true, systemName);
  const node = Number(process.versions.node.split('.')[0]);
  add('node', node >= 22, `Node ${process.versions.node}${node >= 22 ? '' : ', and orc needs 22 or newer'}`, 'Install a newer Node: https://nodejs.org');
  if (named.install) await install();

  const parts = Object.keys(PARTS);
  for (const p of parts) add(p, there(p), there(p) ? PARTS[p].name : `${PARTS[p].name} is not here`, 'Run: orc doctor --install');
  const proof = async (name, work) => {
    try { return [name, true, await work()]; } catch (e) {
      if (e.name !== 'Stopped') throw e;
      return [name, false, e.message, e.fix];
    }
  };
  const tried = await Promise.all([parts.every(there) && proof('builds', builds), proof('draws', draws)]);
  for (const t of tried) if (t) add(...t);
  const clang = systemClang();
  add('clang', clang >= 16, clang ? `clang ${clang} of this computer${clang >= 16 ? '' : ' is older than 16'}, only for a game's own unit tests` : 'no clang of this computer; without it `orc check` can\'t run a game\'s own unit tests, everything else works', '', false);

  const lines = checks.filter((c) => c.ok || !c.needed).map((c) => `${c.ok ? 'ok     ' : 'without'}  ${c.name}: ${c.what}`);
  return { verdict: problems.length ? 'fail' : 'pass', checks, tools: HOME, problems, lines };
}
