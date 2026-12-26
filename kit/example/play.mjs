// Plays the built example without a screen or a graphics card: it has to win by itself, be lost when nobody plays, start
// again, and be the same twice. It also reads every drawing command, as the page would.
// Usage: node kit/example/play.mjs [game.wasm] [--trace] [--write FILE.play]
// --write puts down what its own player pressed, as a play for `orc play`.
import fs from 'node:fs';
import path from 'node:path';

const file = process.argv.slice(2).find((a) => a.endsWith('.wasm')) ?? path.join(import.meta.dirname, '../../build/example/game.wasm');
const module = new WebAssembly.Module(fs.readFileSync(file));
const ok = (what, why) => { if (!what) { console.error(`play: ${why}`); process.exit(1); } };
ok(!WebAssembly.Module.imports(module).length, 'the module wants imports, and the page has none to give');

const MUST = ['orc_abi', 'orc_about', 'orc_new', 'orc_step', 'orc_draw', 'orc_commands', 'orc_clear', 'orc_numbers', 'orc_camera', 'orc_problem', 'orc_free'];
function open(seed, level) {
  const e = new WebAssembly.Instance(module, {}).exports;
  for (const name of MUST) ok(e[name], `there is no export ${name}`);
  e.__wasm_call_ctors?.();
  let room = 64, out = e.blood_alloc(room, 16) >>> 0;
  // asks again with more room, as the contract says
  const get = (name, ...args) => {
    for (;;) {
      const n = e[name](...args, out, room) >>> 0;
      if (n <= room) return new Uint8Array(e.memory.buffer, out, n).slice();
      e.blood_free(out, room);
      room = n;
      out = e.blood_alloc(room, 16) >>> 0;
    }
  };
  const floats = (name, h, most) => {
    const at = e.blood_alloc(most * 4, 16) >>> 0, n = e[name](h, at, most) >>> 0;
    const all = Array.from(new Float32Array(e.memory.buffer, at, n));
    e.blood_free(at, most * 4);
    return all;
  };
  const text = (...a) => new TextDecoder().decode(get(...a));
  const h = e.orc_new(BigInt(seed), level);
  return {
    e, h, floats, text,
    about: () => JSON.parse(text('orc_about')),
    step: (m = [0, 0, 0, 0, 0, 0]) => e.orc_step(h, ...m),
    numbers: () => Object.fromEntries(text('orc_numbers', h).trimEnd().split('\n').map((l) => l.split(' '))),
    draw(width, height) {
      e.orc_draw(h, width, height, 1);
      const b = get('orc_commands', h);
      e.orc_clear(h);
      return b;
    },
  };
}

/** What a stream draws. Every object has to be made before it is used. */
function read(bytes, made) {
  const w = new Uint32Array(bytes.buffer, 0, bytes.length / 4), draws = { things: 0, triangles: 0 };
  for (let a = 0; a < w.length;) {
    const [code, n] = [w[a], w[a + 1]], at = w.subarray(a + 2, a + 2 + n);
    ok(at.length === n, 'a command is cut off');
    if ([1, 4, 7, 8, 9, 10, 11, 20].includes(code)) { ok(!made.has(at[0]), `object ${at[0]} is made twice`); made.add(at[0]); }
    if (code === 2) ok(made.delete(at[0]), `object ${at[0]} is freed but was never made`);
    if ([3, 13, 16].includes(code)) ok(made.has(at[0]), `object ${at[0]} is used but was never made`);
    if ([14, 15].includes(code)) ok(made.has(at[1]), `object ${at[1]} is used but was never made`);
    if (code === 18) { draws.things += at[1]; draws.triangles += (at[0] / 3) * at[1]; }
    a += 2 + n;
  }
  return draws;
}

const g = open(1, 1), about = g.about();
ok(g.e.orc_abi() === 1, 'another contract version than 1');
ok(about.actions.length === 6 && about.mouse === 'look', 'orc_about says something else than the game');

// it wins by itself
const made = new Set();
let steps = 0, most = 0;
const pressed = [];
for (; g.numbers().state === 'playing' && steps < 60 * 61; steps++) {
  if (steps % 30 === 0) {
    const d = read(g.draw(steps % 60 ? 640 : 800, 360), made);
    ok(d.things > 5 && d.triangles > 100, `picture ${steps} is empty`);
    most = Math.max(most, d.triangles);
    if (process.argv.includes('--trace')) console.log(steps, JSON.stringify(g.numbers()));
  }
  const move = g.floats('orc_auto', g.h, 6);
  pressed.push(move[0]);
  g.step(move);
}
const won = g.numbers();
const write = process.argv.indexOf('--write');
if (write > 0) {
  const lines = ['# What the game\'s own player pressed to win, written down by play.mjs --write.', 'seed 1'];
  for (let i = 0, k; i < pressed.length; i = k) {
    for (k = i; pressed[k] === pressed[i];) k++;
    const names = about.actions.filter((_, a) => pressed[i] >> a & 1).map((a) => a.name);
    lines.push(names.length ? `hold ${names.join('+')} ${k - i}` : `wait ${k - i}`);
  }
  fs.writeFileSync(process.argv[write + 1], `${lines.join('\n')}\nexpect state = won\nexpect coins = 3\n`);
}
ok(won.state === 'won' && won.coins === '3', `its own player doesn't win: ${JSON.stringify(won)} after ${steps} steps`);
ok(g.text('orc_problem', g.h) === '', 'it has a problem');
ok(g.text('orc_words', g.h).includes(' All three!\n'), 'it doesn\'t say that it is won');

// the same again, in another instance, without drawing: the same numbers
const same = open(1, 0);
for (let i = 0; i < steps; i++) same.step(same.floats('orc_auto', same.h, 6));
ok(JSON.stringify(same.numbers()) === JSON.stringify(won), 'played twice, it ends differently');

// again, and then nobody plays
g.step([1 << 5, 0, 0, 0, 0, 0]);
ok(g.numbers().state === 'playing' && g.numbers().coins === '0', 'it doesn\'t start again');
for (let i = 0; i < 60 * 61; i++) g.step();
ok(g.numbers().state === 'lost', 'who does nothing doesn\'t lose');

// a free camera changes only the view
const before = g.text('orc_numbers', g.h);
g.e.orc_free_camera(g.h, 0, 30, 0, 0, 0, 0, 1);
const eye = g.floats('orc_camera', g.h, 11);
ok(eye.length === 11 && eye[1] === 30 && eye[4] === -1 && Math.abs(eye[9] - 1) < 1e-5, `the free camera is elsewhere: ${eye}`);
g.e.orc_free_camera(g.h, 0, 0, 0, 0, 0, 0, 0);
ok(g.floats('orc_camera', g.h, 11)[1] !== 30 && g.text('orc_numbers', g.h) === before, 'the free camera leaves something behind');
g.e.orc_free(g.h);
console.log(`play: won after ${(steps / 60).toFixed(1)} s, lost without a player, the same twice; ${Math.round(steps / 30)} pictures read, up to ${most} triangles. Not looked at: the picture itself.`);
