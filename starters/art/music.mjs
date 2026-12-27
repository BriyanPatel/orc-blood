// The music of the two games, made by numbers and nothing else: no recording, no sample, no melody of anybody's.
// node starters/art/music.mjs [slipstream] [sun-court] [--wav FOLDER]
// Writes assets/music.mp3 of each game: a stereo loop with a little more of itself on both sides, so that it fits wherever a browser moves an .mp3.
// `about` names the part that goes round: .loop_part("music", "music.mp3", 0.12, SECONDS). Needs ffmpeg with libmp3lame.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const R = 48000, TAU = Math.PI * 2, hz = (n) => 440 * 2 ** ((n - 69) / 12);
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "A3", "C#4" -> the number of the key. */
const key = (s) => { const [, l, sharp, o] = /^([A-G])(#?)(\d)$/.exec(s); return NAMES[l] + (sharp ? 1 : 0) + 12 * (Number(o) + 1); };
const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** A loop: what sounds over its end goes on at its beginning. `dry` is heard as it is, `wet` goes into the room. */
class Loop {
  constructor(seconds) { this.n = Math.round(seconds * R); this.dry = [new Float64Array(this.n), new Float64Array(this.n)]; this.wet = [new Float64Array(this.n), new Float64Array(this.n)]; }
  add(at, x, loud, side = 0, room = 0.3) {
    const from = Math.round(at * R), l = Math.cos((side + 1) * Math.PI / 4) * loud, r = Math.sin((side + 1) * Math.PI / 4) * loud;
    for (let i = 0; i < x.length; i++) { const k = (((from + i) % this.n) + this.n) % this.n; this.dry[0][k] += x[i] * l; this.dry[1][k] += x[i] * r; this.wet[0][k] += x[i] * l * room; this.wet[1][k] += x[i] * r * room; }
  }
  /** Eight delays that feed each other. Two rounds are played and the second is taken, so that the end already rings at the beginning. */
  room(long, dull) {
    const d = [1427, 1777, 2131, 2503, 2909, 3307, 3691, 4093], lines = d.map((n) => new Float64Array(n)), low = new Float64Array(8), out = [new Float64Array(this.n), new Float64Array(this.n)];
    const g = d.map((n) => 10 ** (-3 * n / R / long));
    for (let i = 0; i < this.n * 2; i++) {
      const k = i % this.n, y = lines.map((x, j) => x[i % d[j]]);
      let sum = 0;
      for (let j = 0; j < 8; j++) { low[j] += (y[j] - low[j]) * dull; sum += low[j]; }
      for (let j = 0; j < 8; j++) lines[j][i % d[j]] = (low[j] - sum / 4) * g[j] + this.wet[j & 1][k];
      if (i >= this.n) { out[0][k] = (y[0] + y[2] - y[4] + y[6]) * 0.5; out[1][k] = (y[1] - y[3] + y[5] + y[7]) * 0.5; }
    }
    return out;
  }
}

const env = (n, up, down) => (i) => Math.min(1, i / (up * R)) * Math.min(1, (n - i) / (down * R));
/** A soft wide chord tone: three voices a hair apart, few partials, that open and close slowly. */
function pad(note, long, up, down, bright, rnd) {
  const n = Math.round((long + down) * R), e = env(n, up, down), x = new Float64Array(n), f = hz(note);
  for (const off of [-0.0022, 0.0004, 0.0027]) for (let p = 1; p <= 7; p++) {
    const w = TAU * f * p * (1 + off) / R, a = 0.3 / p ** (2.1 - bright), at = rnd() * TAU, slow = TAU * (0.07 + 0.05 * p) / R;
    if (f * p > 5000) break;
    for (let i = 0; i < n; i++) x[i] += Math.sin(w * i + at) * a * (0.75 + 0.25 * Math.sin(slow * i + at));
  }
  for (let i = 0; i < n; i++) { const v = e(i); x[i] *= v * v * (3 - 2 * v) * 0.5; }
  return x;
}
/** A round, glassy tone that is struck: one wave bends another, less and less. */
function glass(note, long, bend) {
  const n = Math.round(long * R), x = new Float64Array(n), w = TAU * hz(note) / R;
  for (let i = 0; i < n; i++) { const t = i / R, a = Math.min(1, t / 0.004) * Math.exp(-t * 4.2 / long) * Math.min(1, (n - i) / 480); x[i] = Math.sin(w * i + bend * Math.exp(-t * 9 / long) * Math.sin(w * 2 * i)) * a; }
  return x;
}
/** A plucked string: a burst that runs round in a delay of one wave and loses its top each time. */
function string(note, long, soft, rnd) {
  const f = hz(note), whole = R / f - 0.5, size = Math.floor(whole), part = whole - size, n = Math.round(long * R), x = new Float64Array(n), line = new Float64Array(size + 2);
  let was = 0;
  for (let i = 0; i < size; i++) { was += (rnd() * 2 - 1 - was) * soft; line[i] = was; }
  // plucked at a seventh of its length, as fingers do
  const shape = line.slice(); for (let i = 0; i < size; i++) line[i] = shape[i] - 0.9 * shape[(i + Math.floor(size / 7)) % size];
  const keep = 0.001 ** (1 / (f * long * 0.9));
  let at = 0, last = 0, top = 0;
  const y = new Float64Array(n + size + 2); y.set(line.slice(0, size));
  for (let i = size + 1; i < y.length; i++) { const a = y[i - size] * (1 - part) + y[i - size - 1] * part; y[i] = (a * 0.5 + last * 0.5) * keep; last = a; at = i; }
  for (let i = 0; i < n; i++) { x[i] = y[i] * Math.min(1, (n - i) / 960); top = Math.max(top, Math.abs(x[i])); }
  for (let i = 0; i < n; i++) x[i] /= top || 1;
  return x;
}
/** A breath with a tone in it, for a melody that is held. */
function breath(note, long, rnd) {
  const n = Math.round((long + 0.18) * R), e = env(n, 0.07, 0.2), x = new Float64Array(n), w = TAU * hz(note) / R;
  let low = 0, turn = 0;
  for (let i = 0; i < n; i++) { const t = i / R, shake = 1 + 0.0045 * Math.min(1, t / 0.5) * Math.sin(TAU * 4.8 * t); turn += w * shake; low += ((rnd() * 2 - 1) - low) * 0.12; const o = 0.6 + 0.4 * Math.min(1, t / 0.35); x[i] = (Math.sin(turn) + 0.42 * o * Math.sin(2 * turn + 0.4) + 0.26 * o * Math.sin(3 * turn + 1.1) + 0.12 * o * Math.sin(4 * turn) + 0.07 * o * Math.sin(5 * turn + 0.7) + low * 0.30) * e(i) * 0.6; }
  return x;
}
function bass(note, long) {
  const n = Math.round(long * R), e = env(n, 0.012, 0.09), x = new Float64Array(n), w = TAU * hz(note) / R;
  // the second and third are what a laptop still plays of it
  for (let i = 0; i < n; i++) { const t = i / R; x[i] = (Math.sin(w * i) + 0.45 * Math.sin(2 * w * i) * Math.exp(-t * 2.5) + 0.22 * Math.sin(3 * w * i) * Math.exp(-t * 4)) * e(i) * Math.exp(-t * 0.9); }
  return x;
}
/** A drum of skin: a tone that falls, and a little of the hand. */
function skin(from, to, long, hand, rnd) {
  const n = Math.round(long * R), x = new Float64Array(n);
  let turn = 0, low = 0;
  for (let i = 0; i < n; i++) { const t = i / R; turn += TAU * (to + (from - to) * Math.exp(-t * 28)) / R; low += ((rnd() * 2 - 1) - low) * 0.35; x[i] = (Math.sin(turn) * Math.exp(-t * 5 / long) + low * hand * Math.exp(-t * 70)) * Math.min(1, i / 60) * Math.min(1, (n - i) / 480); }
  return x;
}
/** A short breath of sand. */
function sand(long, rnd) {
  const n = Math.round(long * R), x = new Float64Array(n);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) { const v = rnd() * 2 - 1; a += (v - a) * 0.55; b += (a - b) * 0.25; const t = i / n; x[i] = (a - b) * Math.min(1, t / 0.18) * (1 - t) ** 2; }
  return x;
}

/** Slipstream: 104 beats a minute, 24 bars. A run of eighths over slow chords, a call that comes in the second third, more air in the last. */
function slipstream() {
  const beat = 60 / 104, bar = beat * 4, bars = 24, L = new Loop(bars * bar), rnd = dice(7);
  // two bars each
  const chords = [['A2', 'E3', 'G3', 'B3', 'C4'], ['F2', 'C3', 'E3', 'A3', 'C4'], ['C3', 'G3', 'B3', 'D4', 'E4'], ['G2', 'D3', 'G3', 'A3', 'B3'],
    ['D3', 'A3', 'C4', 'E4', 'F4'], ['A2', 'E3', 'G3', 'C4', 'E4'], ['F2', 'C3', 'G3', 'A3', 'E4'], ['E2', 'B2', 'E3', 'A3', 'B3'],
    ['A2', 'E3', 'G3', 'B3', 'C4'], ['F2', 'C3', 'E3', 'A3', 'C4'], ['D3', 'A3', 'C4', 'E4', 'F4'], ['E2', 'B2', 'E3', 'G3', 'D4']].map((c) => c.map(key));
  const order = [1, 3, 4, 2, 3, 4, 2, 3, 1, 4, 3, 2, 4, 3, 2, 3];
  chords.forEach((c, n) => {
    const at = n * 2 * bar, full = n >= 4 && n < 8;
    c.slice(1).forEach((k, i) => L.add(at, pad(k, 2 * bar - 0.3, 1.1, 1.6, full ? 0.95 : 0.7, rnd), 0.075, [-0.7, 0.5, -0.3, 0.75][i], 0.55));
    // the bass goes with the ship: long, and a push before the next bar
    for (const b of [0, 1]) for (const [t, l, v] of [[0, 1.4, 1], [1.5, 0.45, 0.55], [2.5, 0.9, 0.8], [3.5, 0.4, 0.5]]) if (n > 0 || b > 0 || t === 0) L.add(at + b * bar + t * beat, bass(c[0] < 40 ? c[0] + 12 : c[0], l * beat), 0.088 * v, 0, 0.04);
    for (let s = 0; s < 16; s++) {
      const high = c[order[s]] + 12, v = [1, 0.55, 0.75, 0.6][s % 4] * (n === 0 ? s / 16 : 1) * (n >= 8 && n < 10 ? 0.7 : 1);
      L.add(at + s * beat / 2 + (s % 2) * 0.012, glass(high, 0.62, 1.5 + 0.9 * v), 0.105 * v, s % 2 ? 0.55 : -0.55, 0.5);
      // its echo, three eighths later on the other side
      L.add(at + (s + 3) * beat / 2, glass(high, 0.45, 1.0), 0.042 * v, s % 2 ? -0.7 : 0.7, 0.7);
    }
    if (n >= 2) for (let b = 0; b < 8; b++) {
      if (b % 4 === 0 || (full && b % 4 === 2)) L.add(at + b * beat, skin(118, 52, 0.26, 0.30, rnd), 0.15, 0, 0.05);
      for (const h of [0, 0.5]) L.add(at + (b + h) * beat, sand(h ? 0.10 : 0.06, rnd), h ? 0.30 : 0.15, h ? 0.35 : -0.25, 0.15);
    }
  });
  // the call: bar, beat, note, how long in beats
  for (const [b, t, k, l] of [[8, 0, 'A4', 3], [8, 3, 'C5', 1], [9, 0, 'E5', 2.5], [9, 2.5, 'D5', 1.5], [10, 0, 'C5', 2], [10, 2, 'B4', 1], [10, 3, 'G4', 1], [11, 0, 'A4', 3.5],
    [12, 0, 'C5', 3], [12, 3, 'D5', 1], [13, 0, 'E5', 2.5], [13, 2.5, 'G5', 1.5], [14, 0, 'E5', 2], [14, 2, 'D5', 1], [14, 3, 'B4', 1], [15, 0, 'E5', 3.5],
    [20, 0, 'A4', 3], [20, 3, 'C5', 1], [21, 0, 'F5', 2], [21, 2, 'E5', 2], [22, 0, 'D5', 3], [22, 3, 'B4', 1], [23, 0, 'E4', 3]]) L.add(b * bar + t * beat, breath(key(k), l * beat * 0.94, rnd), 0.068, 0.1, 0.8);
  return finish(L, 2.6, 0.55);
}

/** Sun Court: 88 beats a minute, 20 bars. Plucked strings over a drone on A, a skin drum with two hands, and a breath that answers. A, G and D
 *  with the small seventh, so that it is warm and never quite at rest. */
function court() {
  const beat = 60 / 88, bar = beat * 4, L = new Loop(20 * bar), rnd = dice(21);
  const chords = 'A A G D A A G D E G D A E G D A A G D A'.split(' '), tones = { A: ['A2', 'E3', 'A3', 'C#4', 'E4'], G: ['G2', 'D3', 'G3', 'B3', 'D4'], D: ['D3', 'A3', 'D4', 'F#4', 'A4'], E: ['E2', 'B2', 'E3', 'G3', 'B3'] };
  chords.forEach((c, n) => {
    const at = n * bar, t = tones[c].map(key), quiet = n < 2 || n >= 18;
    L.add(at, pad(key('A2'), bar, 0.8, 1.2, 0.15, rnd), 0.10, -0.3, 0.4);
    L.add(at, pad(key('E3'), bar, 0.8, 1.2, 0.1, rnd), 0.06, 0.35, 0.4);
    // the hand that keeps the time
    [[0, 0], [0.75, 2], [1.5, 3], [2, 1], [2.75, 4], [3.5, 2]].forEach(([b, i], j) => L.add(at + b * beat + rnd() * 0.008, string(t[i], i === 0 ? 2.4 : 1.7, 0.42, rnd), (j === 0 ? 0.20 : 0.125) * (0.9 + 0.2 * rnd()), i === 0 ? -0.1 : -0.45, 0.35));
    if (!quiet) {
      for (const [b, v] of [[0, 1], [1.5, 0.6], [2.5, 0.85]]) L.add(at + b * beat, skin(118, 72, 0.42, 0.25, rnd), 0.22 * v, 0.1, 0.2);
      for (const [b, v] of [[1, 0.9], [2, 0.35], [3, 0.9], [3.5, 0.45], [3.75, 0.3]]) L.add(at + b * beat + rnd() * 0.006, skin(330, 262, 0.11, 0.9, rnd), 0.085 * v, 0.3, 0.3);
      for (let b = 0; b < 8; b++) L.add(at + b * beat / 2, sand(0.07, rnd), b % 2 ? 0.055 : 0.03, 0.55, 0.2);
    }
  });
  const sing = (list, what) => { for (const [b, t, k, l] of list) what(b * bar + t * beat, key(k), l * beat); };
  const pluck = (at, k, l) => L.add(at, string(k, Math.max(0.9, l * 1.8), 0.62, rnd), 0.19, 0.3, 0.45);
  const first = [[2, 0, 'A4', 1], [2, 1, 'B4', 0.5], [2, 1.5, 'D5', 1], [2, 2.5, 'B4', 0.5], [2, 3, 'A4', 1], [3, 0, 'F#4', 1.5], [3, 1.5, 'A4', 0.5], [3, 2, 'D4', 2],
    [4, 0, 'E4', 1], [4, 1, 'A4', 0.5], [4, 1.5, 'B4', 0.5], [4, 2, 'C#5', 1.5], [4, 3.5, 'B4', 0.5], [5, 0, 'A4', 1], [5, 1, 'E4', 3], [6, 0, 'G4', 1], [6, 1, 'B4', 0.5], [6, 1.5, 'D5', 1], [6, 2.5, 'E5', 0.5], [6, 3, 'D5', 1], [7, 0, 'A4', 1.5], [7, 1.5, 'F#4', 0.5], [7, 2, 'A4', 2]];
  sing(first, pluck);
  // the breath answers, and at the end both
  sing([[8, 0, 'B4', 2], [8, 2, 'G4', 1], [8, 3, 'B4', 1], [9, 0, 'D5', 2.5], [9, 2.5, 'B4', 1.5], [10, 0, 'A4', 2], [10, 2, 'F#4', 1], [10, 3, 'A4', 1], [11, 0, 'E4', 3.5], [12, 0, 'B4', 2], [12, 2, 'E5', 2], [13, 0, 'D5', 1.5], [13, 1.5, 'B4', 1], [13, 2.5, 'G4', 1.5], [14, 0, 'A4', 1], [14, 1, 'B4', 1], [14, 2, 'D5', 2], [15, 0, 'C#5', 3.5]], (at, k, l) => L.add(at, breath(k, l * 0.93, rnd), 0.058, -0.15, 0.7));
  sing([[16, 0, 'A4', 1], [16, 1, 'C#5', 0.5], [16, 1.5, 'E5', 1.5], [16, 3, 'C#5', 1], [17, 0, 'D5', 1], [17, 1, 'B4', 0.5], [17, 1.5, 'G4', 2], [18, 0, 'F#4', 1], [18, 1, 'A4', 1], [18, 2, 'B4', 1], [18, 3, 'A4', 1], [19, 0, 'A4', 3]], pluck);
  return finish(L, 1.7, 0.33);
}

function finish(L, long, dull) {
  const room = L.room(long, dull), out = [0, 1].map((c) => L.dry[c].map((v, i) => v + room[c][i] * 0.5));
  // nothing below 30 Hz, round the loop so that no seam comes of it
  for (const x of out) { let low = 0; const k = 1 - Math.exp(-TAU * 30 / R); for (let r = 0; r < 2; r++) for (let i = 0; i < x.length; i++) { low += (x[i] - low) * k; if (r) x[i] -= low; } }
  let top = 0; for (const x of out) for (const v of x) top = Math.max(top, Math.abs(v));
  for (const x of out) for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] / top * 1.15) / Math.tanh(1.15) * 0.7;
  return out;
}
export function wav([l, r]) {
  const b = Buffer.alloc(44 + l.length * 4), put = dice(1);
  b.write('RIFF', 0); b.writeUInt32LE(36 + l.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(l.length * 4, 40);
  for (let i = 0; i < l.length; i++) { b.writeInt16LE(Math.round(l[i] * 32767 + put() - 0.5), 44 + i * 4); b.writeInt16LE(Math.round(r[i] * 32767 + put() - 0.5), 46 + i * 4); }
  return b;
}
/** So much more before the part that goes round, and twice as much behind it, in seconds. */
const MORE = 0.12;
if (process.argv[1] === import.meta.filename) {
  const words = process.argv.slice(2), at = words.indexOf('--wav'), folder = at < 0 ? null : words.splice(at, 2)[1];
  const all = { slipstream: ['space', slipstream], 'sun-court': ['arena', court] }, odd = words.find((w) => !(w in all));
  if (odd) throw Error(`there is no piece ${odd}: ${Object.keys(all).join(', ')}`);
  for (const name of words.length ? words : Object.keys(all)) {
    const [game, make] = all[name], x = make(), whole = wav(x), body = whole.subarray(44), more = Math.round(MORE * R) * 4;
    if (folder) { fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(path.join(folder, `${name}.wav`), whole); }
    const to = path.join(import.meta.dirname, '..', game, 'assets/music.mp3');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', String(R), '-ac', '2', '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', to], { input: Buffer.concat([body.subarray(body.length - more), body, body.subarray(0, more * 2)]), stdio: ['pipe', 'inherit', 'inherit'] });
    console.log(`${path.relative(process.cwd(), to)}: ${fs.statSync(to).size} bytes, goes round from ${MORE} s on, ${(x[0].length / R).toFixed(6)} s long`);
  }
}
