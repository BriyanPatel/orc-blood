// The pinned programs: Blood, and the part of LLVM that turns its output into WebAssembly. They lie in one folder for
// all games of a computer, never in a game and never in the system.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { stopped } from './say.mjs';

export const BLOOD = '0.0.23';
const LLVM = '35.0';      // wasi-sdk's number; it holds LLVM 23.1.6
const system = `${process.platform}-${process.arch}`;
export const HOME = path.resolve(process.env.ORC_HOME || path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), 'orc-blood'));
const CACHE = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'orc-blood');

// To change a version, change its number and sums here and the number in every workspace.blood, and run all tests before and after.
const blood = (host, sha) => ({ url: `https://github.com/anomalyco/blood/releases/download/v${BLOOD}/blood-${BLOOD}-${host}.tar.gz`, sha });
const llvm = (host, sha) => ({ url: `https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-${LLVM.split('.')[0]}/wasi-sdk-${LLVM}-${host}.tar.gz`, sha });
const SYSTEMS = {
  'linux-x64': { blood: blood('linux-x86_64', '22bc7b4896607dfc0d69dab91db54416b94367b81646e77d12054f682866ec9a'), llvm: llvm('x86_64-linux', '92848e3c1e3ba924d88489232ab916af7e7ff143ae9dd5f0e437ee0ba4e88d72') },
  'darwin-arm64': { blood: blood('macos-arm64', 'f211878a859e2c230a952092a10b07979783afc18d68ab321f4ea927c3e34355'), llvm: llvm('arm64-macos', '257b6c4cf1fa06006418c59e7c53a5ccf7d7020a8f18698ddef5550c17db3109') },
};
export const pins = SYSTEMS[system];
export const systemName = system;

export const PARTS = {
  blood: { name: `Blood ${BLOOD}`, folder: `blood-${BLOOD}`, program: 'blood', strip: 0, size: '134 MB', wanted: () => true },
  // Of wasi-sdk only clang, the linker and their libraries: 560 MB would lie there otherwise. Its clang has always the
  // age of its linker; a newer clang of the system writes files that an older linker refuses.
  llvm: { name: 'clang and wasm-ld for WebAssembly (LLVM 23.1.6)', folder: `llvm-${LLVM}`, program: 'bin/wasm-ld', strip: 1, size: '195 MB', wanted: (f) => /^[^/]+\/(bin\/(clang|clang-\d+|lld|wasm-ld)|lib\/lib(LLVM|clang-cpp|edit|xml2)[^/]*\.(so|dylib)[^/]*|VERSION)$/.test(f) },
};
export const folderOf = (part) => path.join(HOME, PARTS[part].folder);
/** Whether a part is there as it was pinned. */
export function there(part) {
  try { return fs.readFileSync(path.join(folderOf(part), '.sha256'), 'utf8').trim() === pins[part].sha && fs.existsSync(path.join(folderOf(part), PARTS[part].program)); } catch { return false; }
}

async function download(url, file, sha, tell) {
  const answer = await fetch(url, { redirect: 'follow' }).catch((e) => { throw stopped(`${new URL(url).host} can't be reached: ${e.cause?.code ?? e.message}`, 'Check the connection and run the same command again.'); });
  if (!answer.ok) throw stopped(`${url} answered ${answer.status}`, 'Try again later.');
  const sum = crypto.createHash('sha256'), all = Number(answer.headers.get('content-length')) || 0;
  let got = 0, told = 0;
  await pipeline(Readable.fromWeb(answer.body), new Transform({
    transform(bytes, _, next) {
      sum.update(bytes);
      got += bytes.length;
      if (all && got / all >= told + 0.25) { told = Math.floor(got / all * 4) / 4; tell(`  ${Math.round(told * 100)}%`); }
      next(null, bytes);
    },
  }), fs.createWriteStream(file));
  if (sum.digest('hex') !== sha) throw stopped(`the file from ${url} is not the one that was pinned (its SHA-256 differs)`, 'Do not use it. Run the command again; if it stays so, somebody changed the file at its source.');
}

/** Brings one part. Other runs may do the same at the same time: whoever is first wins, and nobody sees half of it. */
export async function bring(part, tell) {
  const p = PARTS[part], dest = folderOf(part);
  fs.mkdirSync(HOME, { recursive: true });
  const stage = fs.mkdtempSync(path.join(HOME, '.new-'));
  try {
    tell(`fetching ${p.name}, ${p.size}`);
    const packed = path.join(stage, 'packed.tar.gz'), out = path.join(stage, 'out');
    await download(pins[part].url, packed, pins[part].sha, tell);
    fs.mkdirSync(out);
    const tar = (...a) => {
      const r = spawnSync('tar', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
      if (r.status !== 0) throw stopped(`tar can't unpack ${p.name}: ${r.error?.message ?? r.stderr.trim().split('\n').at(-1)}`, 'Install tar, or make room on the disk.');
      return r.stdout;
    };
    const names = tar('-tzf', packed).split('\n').filter((f) => f && p.wanted(f));
    const list = path.join(stage, 'names');
    fs.writeFileSync(list, names.join('\n'));
    if (p.strip) tar('-xzf', packed, '-C', out, `--strip-components=${p.strip}`, '-T', list); else tar('-xzf', packed, '-C', out);
    if (!fs.existsSync(path.join(out, p.program))) throw stopped(`${p.name} has no ${p.program} in it`, 'The file was laid out anew. orc has to be mended.');
    fs.writeFileSync(path.join(out, '.sha256'), `${pins[part].sha}\n`);
    if (there(part)) return;
    fs.rmSync(dest, { recursive: true, force: true });
    try { fs.renameSync(out, dest); } catch (e) { if (!there(part)) throw e; }
  } finally { fs.rmSync(stage, { recursive: true, force: true }); }
}

/** What Blood runs with. HOME stays as it is: Git finds its login there. */
export function bloodEnv({ wasm = false } = {}) {
  const env = {
    ...process.env,
    BLOOD_HOME: path.join(HOME, 'blood-home'),
    BLOOD_CACHE_DIR: path.join(CACHE, 'blood'),      // Blood refuses a cache inside a checkout
    BLOOD_PKG_CACHE: path.join(CACHE, 'packages'),
    BLOOD_CACHE_MAX_GB: process.env.BLOOD_CACHE_MAX_GB || '2',      // it never tidies up by itself
    BLOOD_TOOLCHAIN: 'local',
    BLOOD_CALLS: 'off',
  };
  if (wasm) {
    env.BLOOD_WASM_LD = path.join(folderOf('llvm'), 'bin/wasm-ld');
    env.BLOOD_CC = path.join(folderOf('llvm'), 'bin/clang');
    // Blood's SIMD builds for WebAssembly get some 16-bit shifts wrong: github.com/anomalyco/blood/issues/4424
    env.BLOOD_CPU = '-mno-simd128';
  }
  return env;
}

/** Runs Blood in a folder: { code, out, err }. */
export function runBlood(args, { cwd, wasm = false } = {}) {
  for (const part of wasm ? ['blood', 'llvm'] : ['blood']) if (!pins || !there(part)) throw stopped(pins ? `${PARTS[part].name} is not here` : `orc knows no Blood for ${system}`, pins ? 'Run: orc doctor --install' : 'Use Linux on x86-64 or a Mac with Apple silicon.');
  fs.mkdirSync(path.join(CACHE, 'blood'), { recursive: true });
  return new Promise((done, fail) => {
    const child = spawn(path.join(folderOf('blood'), 'blood'), args, { cwd, env: bloodEnv({ wasm }), stdio: ['ignore', 'pipe', 'pipe'] });
    const parts = { out: [], err: [] };
    child.stdout.on('data', (d) => parts.out.push(d));
    child.stderr.on('data', (d) => parts.err.push(d));
    const end = () => child.kill();
    process.once('exit', end);
    child.on('error', fail);
    child.on('close', (code, signal) => {
      process.off('exit', end);
      done({ code: code ?? 1, signal, out: Buffer.concat(parts.out).toString(), err: Buffer.concat(parts.err).toString() });
    });
  });
}

/** The version of the system's clang, or 0. Only `blood test` needs it: tests run as a program of this computer. */
export function systemClang() {
  const r = spawnSync('clang', ['--version'], { encoding: 'utf8' });
  return Number(/clang version (\d+)/.exec(r.stdout ?? '')?.[1] ?? 0);
}
