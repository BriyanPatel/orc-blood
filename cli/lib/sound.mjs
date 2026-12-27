// orc sound: what a game's sounds are like, for somebody who can't hear them: numbers, a picture, and a .wav for a person.
// The samples come from the game's own module, so they are the very ones the page plays.
import fs from 'node:fs';
import path from 'node:path';
import { Instance, makeSound, readSounds } from '../web/game.js';
import { RATE } from '../web/sound.js';
import { inLine } from './line.mjs';
import { png } from './png.mjs';
import { build, findGame, isGameError, short } from './project.mjs';
import { options, stopped } from './say.mjs';

export const help = `orc sound [NAME...] [--json]
  Makes the game's sounds and measures them: length, loudest point, how loud it is where it is loudest, how much of it is
  low (below 250 Hz), middle and high (above 2000 Hz), how much a laptop's small speakers carry well (150 to 1500 Hz),
  and its strongest tones. It finds what is clipped, silent, ticks at
  an end, or beeps, and loops whose end doesn't fit their beginning.
  With names it also writes, for each, .orc/sound/NAME.png (above the wave, below the tones over time, 20 Hz at the bottom
  and 20,000 Hz at the top, brighter is louder) and .orc/sound/NAME.wav to listen to.
  Which sounds a play asks for: orc play win --watch sound.pass, or in the play: expect sound.pass >= 3`;

const N = 2048, HOP = 1024, HANN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
const hz = (k) => k * RATE / N;
const db = (power) => 10 * Math.log10(power + 1e-14);
const round = (x, n) => Number(x.toFixed(n));

/** The power at each of N / 2 pitches in the N samples from `at` on. */
export function spectrum(x, at) {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) {
    re[j] = (x[at + i] ?? 0) * HANN[i];
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
  }
  for (let long = 2; long <= N; long <<= 1) for (let k = 0; k < long / 2; k++) {
    const a = -2 * Math.PI * k / long, c = Math.cos(a), s = Math.sin(a);
    for (let p = k; p < N; p += long) {
      const q = p + long / 2, r = re[q] * c - im[q] * s, t = re[q] * s + im[q] * c;
      re[q] = re[p] - r; im[q] = im[p] - t; re[p] += r; im[p] += t;
    }
  }
  return Float64Array.from({ length: N / 2 }, (_, k) => (re[k] ** 2 + im[k] ** 2) * 16 / (N * N));
}

/** What can be told of samples without hearing them. */
export function measure(x, loops = false) {
  const n = x.length;
  let peak = 0, clipped = 0, odd = 0, step = 0, row = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(x[i]);
    if (!Number.isFinite(a)) { odd += 1; continue; }
    if (a > peak) peak = a;
    // one may touch the top; three in a row are cut off
    row = a >= 0.999 ? row + 1 : 0;
    if (row >= 3) clipped += row === 3 ? 3 : 1;
    if (i) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
  }
  if (odd) x = x.map((v) => (Number.isFinite(v) ? v : 0));
  // Where it is loudest, over 0.2 seconds: the length of the silence after it says nothing.
  const wide = Math.min(n, Math.round(RATE * 0.2));
  let sum = 0, most = 0;
  for (let i = 0; i < n; i++) { sum += x[i] ** 2; if (i >= wide) sum -= x[i - wide] ** 2; most = Math.max(most, sum); }
  const mean = new Float64Array(N / 2);
  for (let at = 0; at < n; at += HOP) spectrum(x, at).forEach((p, k) => { mean[k] += p; });
  const share = [0, 0, 0];
  let all = 0, small = 0;
  for (let k = 1; k < N / 2; k++) { all += mean[k]; if (hz(k) >= 150 && hz(k) <= 1500) small += mean[k]; share[hz(k) < 250 ? 0 : hz(k) < 2000 ? 1 : 2] += mean[k]; }
  const tops = [...mean.keys()].filter((k) => k > 0 && mean[k] > mean[k - 1] && mean[k] >= (mean[k + 1] ?? 0)).sort((a, b) => mean[b] - mean[a]).slice(0, 4);
  const near = tops.length ? mean.slice(Math.max(1, tops[0] - 2), tops[0] + 3).reduce((s, p) => s + p, 0) : 0;
  return {
    samples: n, seconds: round(n / RATE, 2), peak: round(peak, 3), loud: round(db(most / Math.max(1, wide)), 1), clipped, odd,
    low: Math.round(share[0] / (all || 1) * 100), middle: Math.round(share[1] / (all || 1) * 100), high: Math.round(share[2] / (all || 1) * 100), carried: Math.round(small / (all || 1) * 100),
    tones: tops.map((k) => Math.round(hz(k))), one: Math.round(near / (all || 1) * 100),
    offset: round(Math.abs(x.reduce((s, v) => s + v, 0) / Math.max(1, n)), 4),
    begins: round(Math.abs(x[0] ?? 0), 4), ends: round(Math.abs(x[n - 1] ?? 0), 4),
    ...(loops && { seam: round(Math.abs((x[0] ?? 0) - (x[n - 1] ?? 0)), 4), step: round(step, 4) }),
  };
}

/** { problems, hints } of one sound. */
export function judged(name, m, loops) {
  const problems = [], hints = [], wrong = (what, fix) => problems.push({ where: name, what, fix }), look = (what, fix) => hints.push({ where: name, what, fix });
  if (m.odd) wrong(`${m.odd} of its samples are infinite or no number`, 'Something is divided by 0 where it is made.');
  else if (!m.samples || m.peak < 0.01) wrong('nothing is to be heard of it', 'Give it a `like` that makes a sound, and look at its numbers.');
  else {
    if (m.clipped) wrong(`${m.clipped} samples are at the very top: it is clipped, and that crackles`, 'Make it less loud. `kit.Tone` never does that; a sound of your own has to stay below 1.');
    if (!loops && (m.begins > 0.02 || m.ends > 0.02)) wrong(`it ${m.begins > 0.02 ? 'begins' : 'ends'} in the middle of a wave (${Math.max(m.begins, m.ends)}), and that is a tick`, 'Let it come and go within a few thousandths of a second.');
    if (loops && m.seam > m.step * 1.5 + 0.002) wrong(`its end doesn't fit its beginning: a jump of ${m.seam}, and the biggest one inside is ${m.step}`, 'Lay what comes after the end softly over the beginning.');
    if (m.offset > 0.02) wrong(`it lies ${m.offset} beside the middle, and that is a knock when it begins and ends`, 'Take what is below 20 Hz out of it.');
    if (m.one > 92 && m.tones[0] > 250) look(`${m.one} % of it is one tone of ${m.tones[0]} Hz: that is a beep`, 'Give it more body and more rough, or build it on another `like`.');
    if (m.carried < 25 && m.low > 50) look(`only ${m.carried} % of it lies between 150 and 1500 Hz and ${m.low} % below 250 Hz: the small speakers of a laptop hardly play it`, 'More rough or bright, less body, or a higher pitch.');
    if (m.high > 85) look(`${m.high} % of it lies above 2000 Hz: that is thin and sharp`, 'More body, less bright.');
  }
  return { problems, hints };
}

/** All of a module's sounds, made and measured: { list, problems, hints }, and `each(sound, samples, measured)` on the way. */
export function heardOf(module, only = [], each = () => {}) {
  let instance = new Instance(module);
  const list = readSounds(instance), hints = [], problems = list.odd.filter((s) => !only.length || only.includes(s.name)).map(({ name, wrong }) => ({ where: name, ...(wrong === 'own'
    ? { what: '`about` retunes a sound of the game\'s own, and that does nothing', fix: 'Write the numbers into its `.sound(..)`.' }
    : wrong === 'like' ? { what: 'its `like` is one of the game\'s own sounds, and it is made from a click instead', fix: 'Take one of the kit\'s own as `like`: .Pass, .Hit, .Engine, ...' }
    : { what: '`about` retunes it with a `like` that ' + (list.find((s) => s.name === name)?.loops ? 'sounds once, and this one is a loop' : 'is a loop, and this one sounds once') + ': it stays as the kit made it', fix: 'Take a `like` of the same kind, or add a sound of your own with `.sound(..)`.' }) }));
  for (const [i, s] of list.entries()) {
    if (only.length && !only.includes(s.name)) continue;
    let x;
    // After a trap nothing works in that instance any more, and the other sounds are still to be judged.
    try { x = makeSound(instance, i); } catch (e) { if (!isGameError(e)) throw e; problems.push({ where: s.name, what: e.message, fix: e.fix }); instance = new Instance(module); continue; }
    const m = measure(x, s.loops), j = judged(s.name, m, s.loops);
    problems.push(...j.problems);
    hints.push(...j.hints);
    each(s, x, m);
  }
  return { list, problems, hints };
}

export function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v || 0)) * 32767), 44 + i * 2));
  return b;
}
/** The wave above, its tones over time below. */
export function picture(x) {
  const [W, H, S] = [960, 160, 320], pic = new Uint8Array(W * (H + S)).fill(18);
  for (let px = 0; px < W; px++) {
    let lo = 0, hi = 0;
    for (let i = Math.floor(px / W * x.length); i < Math.max(Math.floor(px / W * x.length) + 1, Math.floor((px + 1) / W * x.length)); i++) { lo = Math.min(lo, x[i] ?? 0); hi = Math.max(hi, x[i] ?? 0); }
    for (let y = 0; y < H; y++) { const v = 1 - 2 * (y + 0.5) / H; if ((v >= lo && v <= hi) || y === H / 2) pic[y * W + px] = 210; }
    const s = spectrum(x, Math.floor(px / W * x.length) - N / 2);
    for (let y = 2; y < S; y++) { const k = Math.max(1, Math.min(N / 2 - 1, Math.round(20 * 1000 ** (1 - y / S) * N / RATE))); pic[(H + y) * W + px] = Math.max(0, Math.min(255, (db(s[k]) + 90) * 3.2)); }
  }
  return png(W, H + S, (px, y) => pic[y * W + px]);
}

export async function sound(argv) {
  const { plain } = options(argv, {}), game = findGame();
  return inLine(game, 'orc sound', async () => {
    const { module, problems } = await build(game);
    if (!module) return { verdict: 'fail', problems, lines: ['The game doesn\'t build, so no sound was made.'] };
    try {
      const list = readSounds(new Instance(module)), out = path.join(game, '.orc/sound');
      if (!list.length) throw stopped('this game has no sounds', 'Its engine is older than they are. Compare game/web.blood with that of a game that `orc new` just made.');
      const none = plain.find((p) => !list.some((s) => s.name === p));
      if (none) throw stopped(`there is no sound ${none}`, `There are: ${list.map((s) => s.name).join(', ')}.`);
      const lines = ['  name        length  peak   loud     low mid high  laptop  strongest tones'], sounds = [];
      const { problems: wrong, hints } = heardOf(module, plain, (s, x, m) => {
        const files = {};
        if (plain.length) {
          fs.mkdirSync(out, { recursive: true });
          for (const [kind, make] of [['png', picture], ['wav', wav]]) { const f = path.join(out, `${s.name}.${kind}`); fs.writeFileSync(f, make(x)); files[kind] = short(game, f); }
        }
        sounds.push({ name: s.name, loops: s.loops, ...m, ...files });
        lines.push(`  ${s.name.padEnd(10)} ${m.seconds.toFixed(2).padStart(5)}s  ${m.peak.toFixed(2)}  ${m.loud.toFixed(1).padStart(5)} dB  ${[m.low, m.middle, m.high].map((v) => String(v).padStart(3)).join(' ')}  ${String(m.carried).padStart(4)} %  ${m.tones.map((t) => `${t} Hz`).join(', ')}${s.loops ? '  (loop)' : ''}${files.png ? `\n             ${files.png}, ${files.wav}` : ''}`);
      });
      return { verdict: wrong.length ? 'fail' : 'pass', problems: wrong, hints, sounds, lines, unchecked: ['whether it is beautiful and fits the game: somebody has to listen', 'how all of them sound together', 'whether the game asks for them at the right moment: orc play FILE --watch sound.NAME'] };
    } catch (e) {
      if (!isGameError(e)) throw e;
      return { verdict: 'fail', problems: [{ where: 'the sounds', what: e.message, fix: e.fix }], lines: [] };
    }
  });
}
