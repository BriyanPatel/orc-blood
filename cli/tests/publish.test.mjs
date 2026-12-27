// orc publish: what is in the folder, what keeps a game from being published, and what a first visit finds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { visit } from '../lib/visit.mjs';
import { game, says } from './kit.mjs';

const files = (g) => fs.readdirSync(g.file('publish'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(g.file('publish'), path.join(e.parentPath, e.name))).sort();

test('a game without a fault: the folder, its licences, and what others put there stays', async () => {
  const g = game(({ write, swap }) => { swap('game/game.blood', '"Test square"', '"Test <square> & more"'); write('CREDITS.md', 'Made by <nobody> & friends.'); write('assets/extra.txt', 'x'); });
  try {
    const { code, json } = await g.orc('publish', '--json');
    assert.equal(code, 0, JSON.stringify(json.problems));
    const web = fs.readdirSync(path.join(import.meta.dirname, '../web'));
    assert.deepEqual(files(g), [...web, 'game.wasm', 'licences.html', 'assets/colours.txt', 'assets/extra.txt'].sort());
    const page = g.read('publish/index.html').toString(), licences = g.read('publish/licences.html').toString();
    assert.match(page, /<title>Test &lt;square&gt; &amp; more<\/title>/);
    assert.match(page, /rel="license" href="licences\.html"/);
    for (const what of [/Made by &lt;nobody&gt; &amp; friends/, /The engine, ORC BLOOD/, /Apache License/, /Blood 0\.0\.23/, /Unicode/]) assert.match(licences, what);
    assert.ok(json.unchecked.some((u) => /your web host/.test(u)));
    assert.ok(json.firstVisit.files.includes('game.wasm') && !json.firstVisit.files.includes('licences.html'));

    fs.writeFileSync(g.file('publish/CNAME'), 'example.com');
    fs.rmSync(g.file('assets/extra.txt'));
    const again = await g.orc('publish', '--json');
    assert.equal(again.code, 0, JSON.stringify(again.json.problems));
    assert.deepEqual(again.json.leftAlone, ['CNAME']);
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
