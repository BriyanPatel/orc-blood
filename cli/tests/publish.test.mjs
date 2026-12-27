// orc publish: what is in the folder, what keeps a game from being published, and what a first visit finds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { NOBODY } from '../lib/new.mjs';
import { folderOf } from '../lib/tools.mjs';
import { visit } from '../lib/visit.mjs';
import { game, says } from './kit.mjs';

const files = (g) => fs.readdirSync(g.file('publish'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(g.file('publish'), path.join(e.parentPath, e.name))).sort();

test('a game without a fault: the folder, its licences, and what others put there stays', async () => {
  const g = game(({ write, swap }) => { swap('game/game.blood', '"Test square"', '"Test <square> & more"'); write('CREDITS.md', 'Made by <nobody> & friends, me@example.com.'); write('assets/extra.txt', 'x'); });
  try {
    fs.mkdirSync(g.file('elsewhere/deep'), { recursive: true });
    fs.writeFileSync(g.file('elsewhere/deep/secret.txt'), 'secret');
    fs.symlinkSync(g.file('elsewhere'), g.file('assets/linked'));      // what is behind a link never goes along
    const { code, json } = await g.orc('publish', '--json');
    assert.equal(code, 0, JSON.stringify(json.problems));
    const web = fs.readdirSync(path.join(import.meta.dirname, '../web'));
    assert.deepEqual(files(g), [...web, 'game.wasm', 'licences.html', 'assets/colours.txt', 'assets/extra.txt'].sort());
    const page = g.read('publish/index.html').toString(), licences = g.read('publish/licences.html').toString();
    assert.match(page, /<title>Test &lt;square&gt; &amp; more<\/title>/);
    const sizes = JSON.parse(/id="orc-files">(.*?)<\/script>/.exec(page)[1]);
    assert.deepEqual(sizes, Object.fromEntries(['game.wasm', 'assets/colours.txt', 'assets/extra.txt'].map((f) => [f, g.read(`publish/${f}`).length])));
    assert.match(page, /rel="license" href="licences\.html"/);
    for (const what of [/Made by &lt;nobody&gt; &amp; friends/, /The engine, ORC BLOOD/, /Apache License/, /Blood 0\.0\.23/, /Unicode/]) assert.match(licences, what);
    // The guard's list and the texts name the same addresses: no more, and none is missing.
    const mails = (t) => [...new Set(t.match(/[\p{L}\p{N}._%+-]+@(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}/gu))].filter((m) => !/@(users\.noreply\.github|example)\.com$/.test(m)).sort();
    assert.deepEqual(mails(licences), JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../tools/files.json'), 'utf8'))['publish/licences.html'].addresses);
    const shown = licences.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
    assert.ok(shown.includes(fs.readFileSync(path.join(folderOf('blood'), 'THIRD-PARTY-NOTICES.md'), 'utf8').trim()), 'the notices are word for word');
    assert.ok(json.unchecked.some((u) => /your web host/.test(u)));
    assert.ok(json.firstVisit.files.includes('game.wasm') && !json.firstVisit.files.includes('licences.html'));

    fs.writeFileSync(g.file('publish/CNAME'), 'example.com');
    assert.ok(!(json.hints ?? []).some((h) => h.where === 'CREDITS.md'));
    fs.writeFileSync(g.file('CREDITS.md'), NOBODY);
    fs.rmSync(g.file('assets/extra.txt'));
    const again = await g.orc('publish', '--json');
    assert.equal(again.code, 0, JSON.stringify(again.json.problems));
    assert.deepEqual(again.json.leftAlone, ['CNAME']);
    assert.ok(says({ problems: again.json.hints }, /CREDITS\.md/, /doesn't say yet who made/));
    assert.ok(!files(g).includes('assets/extra.txt'), 'what the game has no more is gone');
    assert.ok(files(g).includes('CNAME'));

    // A fault later: the good one stays as it is.
    const before = g.read('publish/game.wasm');
    fs.writeFileSync(g.file('game/more.blood'), 'namespace game\npub fn more() -> u32 { missing }\n');
    const bad = await g.orc('publish', '--json');
    assert.equal(bad.code, 1);
    assert.ok(says(bad.json, /more\.blood/, /missing/));
    assert.ok(before.equals(g.read('publish/game.wasm')));
  } finally { g.end(); }
});

test('not published: a folder of somebody\'s computer in it, a game that stops when played, and a place that holds something else', async () => {
  const [secret, stops, taken] = [
    game(({ write }) => write('assets/model.txt', `made in ${path.join('/', 'home', 'somebody', 'secret')}/file`)),
    // Without its unit test, which would find it before.
    game(({ swap, remove }) => { swap('game/game.blood', 'if held & RIGHT != 0 { g.x += 0.0625 }', 'if held & RIGHT != 0 { g.over = g.wants[9].len().to_u32() }'); remove('game/game_tests.blood'); }),
    game(({ write }) => write('site/diary.txt', 'mine')),
  ];
  try {
    const [a, b, c] = await Promise.all([secret.orc('publish', '--json'), stops.orc('publish', '--json'), taken.orc('publish', '--out', 'site', '--json')]);
    assert.equal(a.code, 1);
    assert.ok(says(a.json, /^assets\/model\.txt$/, /somebody's computer/));
    assert.ok(!JSON.stringify(a.json).includes('secret'), 'and it doesn\'t repeat it');
    assert.equal(b.code, 1);
    assert.ok(says(b.json, /the page/, /stops while somebody plays.*index past the end/), JSON.stringify(b.json.problems));
    assert.equal(c.code, 2);
    assert.match(c.json.problems[0].what, /holds something else/);
    for (const g of [secret, stops]) assert.ok(!fs.existsSync(g.file('publish')));
    assert.deepEqual(fs.readdirSync(taken.file('site')), ['diary.txt']);
  } finally { for (const g of [secret, stops, taken]) g.end(); }
});

test('--out never writes into the game itself, through a link, or over something else', async () => {
  const g = game(({ write }) => write('elsewhere/x', 'x'));
  try {
    fs.symlinkSync(g.file('elsewhere'), g.file('link'));
    fs.mkdirSync(g.file('empty'));
    for (const [to, what] of [['.orc/publish', /part of the game/], ['plays', /part of the game/], ['assets/site', /part of the game/], ['Game', /part of the game/], ['.', /own folder/], ['..', /own folder/], ['link', /is a link/], ['elsewhere', /holds something else/]]) {
      const { code, json } = await g.orc('publish', '--out', to, '--json');
      assert.equal(code, 2, to);
      assert.match(json.problems[0].what, what, to);
    }
    assert.deepEqual(fs.readdirSync(g.file('elsewhere')), ['x']);
  } finally { g.end(); }
});

test('private things: folders, keys, and words packed into a picture, each by its place and never repeated', async () => {
  const chunk = (kind, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length, 0); b.write(kind, 4, 'latin1'); data.copy(b, 8); return b; }, folder = (...p) => path.join('/', ...p, 'model.blend');
  const g = game(() => {});
  try {
    const put = (f, b) => fs.writeFileSync(g.file(`assets/${f}`), b);
    fs.writeFileSync(g.file('CREDITS.md'), '- assets/words.png: Jo Doe, CC0\n');
    put('low.txt', folder('users', 'alice', 'work'));
    put('wide.bin', Buffer.from(folder('home', 'alice'), 'utf16le'));
    put('key.txt', `-----BEGIN ${'PRIVATE KEY'}-----`);
    put('token.txt', `gh${'p_'}${'a1B2'.repeat(9)}`);
    put('mail.txt', 'alice@example.com');
    put('words.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('zTXt', Buffer.concat([Buffer.from('from\0\0'), zlib.deflateSync(Buffer.from(folder('home', 'alice')))])), chunk('IEND', Buffer.alloc(0))]));
    const { code, json } = await g.orc('publish', '--json');
    assert.equal(code, 1);
    assert.deepEqual(json.problems.map((p) => p.where).sort(), ['assets/key.txt', 'assets/low.txt', 'assets/token.txt', 'assets/wide.bin', 'assets/words.png']);
    assert.ok(json.hints.some((h) => h.where === 'assets/mail.txt'));
    assert.ok(!/alice|a1B2/.test(JSON.stringify(json)));
  } finally { g.end(); }
});

test('a shader that breaks only while somebody plays keeps a game from being published', async () => {
  const g = game(({ swap }) => swap('game/game.blood', 'if held & SMUDGE != 0 { g.smudge = true }', 'if held & (SMUDGE | RIGHT) != 0 && g.steps > 1 && !g.peeks { g.smudge = true; g.peeks = true }'));
  try {
    const { code, json } = await g.orc('publish', '--json');
    assert.equal(code, 1);
    assert.ok(says(json, /the page/, /colour_of_nothing/), JSON.stringify(json.problems));
  } finally { g.end(); }
});

test('a first visit finds other places, addresses from the top, missing files and a page that shows nothing', async () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'orc-visit-'));
  const page = (script) => fs.writeFileSync(path.join(at, 'index.html'), `<!doctype html><canvas width="640" height="360"></canvas><div id="words"></div><div id="stop" hidden></div><script>const g = document.querySelector('canvas').getContext('2d'); const draw = () => { g.fillStyle = 'red'; g.fillRect(0, 0, 99, 99); }; ${script}</script>`);
  try {
    page('draw();');
    assert.deepEqual((await visit(at)).problems, []);
    page('fetch("https://example.com/x").catch(() => {}); draw();');
    assert.match((await visit(at)).problems[0].what, /asks another place: example\.com/);
    page('fetch("/top.txt"); fetch("gone.txt"); setTimeout(draw, 500);');
    assert.deepEqual((await visit(at)).problems.map((p) => p.where).sort(), ['/top.txt', 'gone.txt']);
  } finally { fs.rmSync(at, { recursive: true }); }
});
