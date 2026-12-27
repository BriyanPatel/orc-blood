// orc see with the test game: pictures without a window and without a graphics card. Needs the browser.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { launch } from '../lib/browser.mjs';
import { game, says } from './kit.mjs';

const g = game(({ write }) => {
  write('plays/smudge.play', 'wait 5\ntap smudge\nwait 5\n');
  write('plays/ask.play', 'tap ask\nwait 5\n');
  write('plays/crash.play', 'wait 5\ntap crash\n');
});
after(g.end);
const size = (png) => [png.readUInt32BE(16), png.readUInt32BE(20)];
/** The colour of one place, 0 to 1 from the left and the top. */
async function colour(png, x, y) {
  const browser = await launch(), page = await browser.newPage();
  try {
    return await page.evaluate(async ([b64, x, y]) => {
      const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), c = new OffscreenCanvas(i.width, i.height).getContext('2d');
      c.drawImage(i, 0, 0);
      return [...c.getImageData(Math.floor(x * i.width), Math.floor(y * i.height), 1, 1).data.slice(0, 3)];
    }, [png.toString('base64'), x, y]);
  } finally { await browser.close(); }
}
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 3);
const SQUARE = [230, 77, 26], AIR = [13, 13, 51];

test('one picture: the square in the middle, the air around it, the words on top, and the numbers', async () => {
  const { code, json } = await g.orc('see', '--size', '640x360', '--json');
  assert.equal(code, 0, JSON.stringify(json.problems));
  assert.equal(json.file, '.orc/see/picture.png');
  assert.equal(json.step, 60);
  assert.deepEqual(json.camera.eye, [0, 0, 5]);
  assert.deepEqual(json.camera.ahead, [0, 0, -1]);
  assert.deepEqual(json.drawn, { passes: 1, draws: 1, instances: 1, triangles: 2, words: 3, width: 640, height: 360 });
  assert.equal(json.numbers.state, 'playing');
  const png = g.read(json.file);
  assert.deepEqual(size(png), [640, 360]);
  assert.ok(near(await colour(png, 0.5, 0.5), SQUARE), String(await colour(png, 0.5, 0.5)));
  assert.ok(near(await colour(png, 0.9, 0.2), AIR), String(await colour(png, 0.9, 0.2)));
  // Without the words the rest is the same, and far less is in the file.
  const bare = await g.orc('see', '--size', '640x360', '--no-words', '--out', 'bare.png', '--json'), without = g.read('bare.png');
  assert.ok(bare.code === 0 && without.length < png.length * 0.8 && near(await colour(without, 0.5, 0.5), SQUARE), `${without.length} of ${png.length}`);
});

test('after a play the square is where the play brought it, and the same call gives the same picture', async () => {
  const a = await g.orc('see', 'win', '--at', '30', '--size', '640x360', '--out', 'a.png', '--json'), b = await g.orc('see', 'win', '--at', '30', '--size', '640x360', '--out', 'b.png', '--json');
  assert.equal(a.json.numbers.x, 1.875);
  assert.ok(g.read('a.png').equals(g.read('b.png')), 'two runs, one picture');
  // x 1.875, half of 360/640 each: 0.53 of half the width right of the middle
  assert.ok(near(await colour(g.read('a.png'), 0.5 + 1.875 * 0.28125 / 2, 0.5), SQUARE));
});

test('a free camera moves the picture and not the game', async () => {
  const { json } = await g.orc('see', '--from', '1,0,5', '--to', '1,0,0', '--lens', '50', '--size', '640x360', '--json');
  assert.equal(json.camera.eye[0], 1);
  assert.equal(json.numbers.x, 0);
  assert.ok(near(await colour(g.read(json.file), 0.5 - 0.28125 / 2, 0.5), SQUARE));
});

test('a shader with a mistake: the line in the game\'s own file', async () => {
  const { code, json } = await g.orc('see', 'smudge', '--json');
  assert.equal(code, 1);
  const p = says(json, /^game\/game\.blood:\d+$/, /colour_of_nothing/);
  assert.ok(p, JSON.stringify(json.problems));
  assert.equal(json.problems.length, 1, 'only the mistake, and not all that follows from it');
  const line = Number(p.where.split(':')[1]);
  assert.match(g.read('game/game.blood').toString().split('\n')[line - 1], /colour_of_nothing/);
});

test('a missing file and a crash are told, with what to do', async () => {
  const [ask, crash] = [await g.orc('see', 'ask', '--json'), await g.orc('see', 'crash', '--json')];
  assert.equal(ask.code, 1);
  assert.ok(says(ask.json, null, /assets\/not\/there\.png/));
  assert.equal(crash.code, 1);
  assert.ok(says(crash.json, null, /stopped inside orc_step/));
});

test('a strip is one sheet, from the beginning to the end', async () => {
  const { code, json } = await g.orc('see', 'win', '--strip', '4', '--size', '160x90', '--json');
  assert.equal(code, 0, JSON.stringify(json.problems));
  assert.equal(json.pictures, 4);
  assert.equal(json.step, 50, 'the last picture is the very end');
  assert.deepEqual(json.expected.map((e) => e.ok), Array(5).fill(true));
  assert.deepEqual(size(g.read(json.file)), [2 * 164 - 4, 2 * 94 - 4]);
});

test('a strip and a film begin where --at says', async () => {
  const [strip, film, late, plain] = await Promise.all([['win', '--strip', '3', '--at', '20', '--for', '10', '--out', 'at.png'], ['win', '--film', '--at', '20', '--for', '10', '--out', 'at.webm'], ['win', '--strip', '3', '--at', '9s'], ['--strip', '2', '--at', '30', '--for', '6', '--out', 'plain.png']].map((a) => g.orc('see', ...a, '--size', '160x90', '--json')));
  for (const [r, step, pictures] of [[strip, 30, 3], [film, 30, 6], [plain, 36, 2]]) assert.deepEqual([r.code, r.json.step, r.json.pictures], [0, step, pictures], JSON.stringify(r.json));
  assert.match((await g.orc('see', 'win', '--strip', '2', '--at', '20', '--for', '10', '--size', '160x90', '--out', 'said.png')).text, /2 pictures of 160 x 90, from step 20 \(0\.33s\) on, the last one after 30 steps/);
  assert.equal(late.code, 2);
  const [zero, none] = await Promise.all([['--at', '0s', '--out', 'zero.png'], ['--strip', '3', '--for', '0s']].map((a) => g.orc('see', 'win', ...a, '--size', '160x90', '--json')));
  assert.deepEqual([zero.code, zero.json.step, none.code], [0, 0, 2], JSON.stringify([zero.json.problems, none.json.problems]));
  assert.match(JSON.stringify(late.json), /the play is over after 0\.83s, and --at is 9\.00s/);
});

test('a film plays in a browser and is as long as the play', async () => {
  const { code, json } = await g.orc('see', 'win', '--film', '--size', '160x90', '--json');
  assert.equal(code, 0, JSON.stringify(json.problems));
  const film = g.read(json.file), browser = await launch(), page = await browser.newPage();
  try {
    const got = await page.evaluate(async (b64) => {
      const v = document.createElement('video');
      v.src = URL.createObjectURL(await (await fetch(`data:video/webm;base64,${b64}`)).blob());
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(Error(v.error.message)); });
      return [v.videoWidth, v.videoHeight, v.duration];
    }, film.toString('base64'));
    assert.deepEqual(got.slice(0, 2), [160, 90]);
    assert.ok(Math.abs(got[2] - json.pictures / 30) < 0.05, String(got));
  } finally { await browser.close(); }
});

test('a black picture under words is still a finding, and so is a strip that begins with nothing', async () => {
  const black = game(({ swap }) => swap('game/game.blood', 'g.put(17, [6, 1, 0, 0])', '')), late = game(({ swap }) => swap('game/game.blood', 'g.put(17, [6, 1, 0, 0])', 'if g.steps >= 30 { g.put(17, [6, 1, 0, 0]) }'));
  try {
    const a = await black.orc('see', '--size', '320x180', '--json'), b = await late.orc('see', 'win', '--strip', '4', '--size', '160x90', '--json');
    assert.equal(a.code, 1);
    assert.ok(says(a.json, /^the picture after 60 steps$/, /drew nothing/), JSON.stringify(a.json.problems));
    assert.equal(b.code, 1);
    assert.ok(says(b.json, /^2 of the pictures, first after 0 steps$/, /drew nothing/), JSON.stringify(b.json.problems));
  } finally { black.end(); late.end(); }
});

test('without a browser it says so and ends', async () => {
  const { spawnSync } = await import('node:child_process'), path = await import('node:path');
  const text = `import { Stage } from ${JSON.stringify(path.join(import.meta.dirname, '../lib/stage.mjs'))}; await Stage.open('.', new Uint8Array(0), { width: 64, height: 64 }).catch((e) => console.log(e.name));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', text], { encoding: 'utf8', timeout: 10000, env: { ...process.env, ORC_HOME: g.at } });
  assert.equal(r.signal, null, 'it ended by itself');
  assert.equal(r.stdout, 'Stopped\n');
});

test('a game that never comes back holds nobody: orc see and orc check say so once and end', async () => {
  const { spawn } = await import('node:child_process'), path = await import('node:path');
  await Promise.all(['see', 'check'].map(async (command) => {
    // Without the unit test: it would run into the same loop, and Blood stops it only after 30 seconds.
    const h = game(({ swap, remove }) => { swap('game/game.blood', 'if g.steps >= 1000000 { return }', 'while g.steps == 3 { g.got = g.got ^ 1 }'); remove('game/game_tests.blood'); });
    try {
      const c = spawn(process.execPath, [path.join(import.meta.dirname, '../orc.mjs'), command, '--json'], { cwd: h.at, stdio: ['ignore', 'pipe', 'ignore'], timeout: 25000, env: { ...process.env, ORC_PATIENCE: '4' } });
      let out = '';
      c.stdout.on('data', (d) => { out += d; });
      assert.deepEqual(await new Promise((done) => { c.on('close', (code, signal) => done([code, signal])); }), [1, null], `${command} ended by itself`);
      assert.ok(says(JSON.parse(out), null, /no answer for 4 seconds/), out);
    } finally { h.end(); }
  }));
});
