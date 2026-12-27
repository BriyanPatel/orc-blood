// A game's own sound files, with a module that has nothing of the kit and no sounds but these. The files are made here, by numbers. Needs the
// tools and the browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { isWavOrMp3, judged, measure, measureAll, nameless, uncredited, wav } from '../lib/sound.mjs';
import { readSounds } from '../web/game.js';
import { RATE, Sounds, softened } from '../web/sound.js';
import { reader } from '../lib/project.mjs';
import { game, says } from './kit.mjs';

const tone = (seconds, loud = 0.5, soft = 0.01) => Float32Array.from({ length: Math.round(RATE * seconds) }, (_, i) => Math.sin(2 * Math.PI * 300 * i / RATE) * loud * (soft ? Math.min(1, i / RATE / soft, (seconds - i / RATE) / soft) : 1));
const SOUNDS = [{ name: 'gate', loops: false, vary: 0, file: 'gate.wav' }, { name: 'rain', loops: true, vary: 0, file: 'sky/rain.wav' }];
const EXPORTS = `/// Sounds from files, and nothing else.
namespace game

@export("orc_sounds")
pub fn c_sounds(mut out: [u8]) -> u32 { copy_out(mut out, std.bytes.of_str("${JSON.stringify(SOUNDS).replaceAll('"', '\\"')}")) }
@export("orc_sound")
pub fn c_sound(_i: u32, mut _out: [f32]) -> u32 { 0 }
@export("orc_heard")
pub fn c_heard(_h: u64, mut out: [u8]) -> u32 { copy_out(mut out, std.bytes.of_str("hold rain 0.5 1\\n")) }
`;

test('sound files are read as the page reads them, and what is wrong with one is told', async () => {
  const g = game(({ write, swap }) => { write('game/sounds.blood', EXPORTS); swap('game/web.blood', 'priv fn copy_out', 'fn copy_out'); });
  const put = (name, bytes) => { fs.mkdirSync(path.dirname(g.file(`assets/${name}`)), { recursive: true }); fs.writeFileSync(g.file(`assets/${name}`), bytes); }, ask = async (...a) => (await g.orc('sound', ...a, '--json')).json;
  try {
    put('Gate.wav', wav(tone(0.5)));
    let r = await ask();
    assert.ok(says(r, /assets\/gate\.wav/, /not there/)?.fix.includes('assets/Gate.wav'), JSON.stringify(r)); assert.ok(says(r, /rain/, /not there/));
    fs.rmSync(g.file('assets/Gate.wav')); put('gate.wav', wav(tone(0.5))); put('sky/rain.wav', wav(tone(1, 0.5, 0)));
    r = await ask();
    assert.equal(r.hints.filter((h) => h.where === 'CREDITS.md').length, 2, JSON.stringify(r.hints));
    assert.deepEqual([r.verdict, r.problems, r.sounds.map((s) => [s.name, s.seconds, s.peak, s.channels])], ['pass', [], [['gate', 0.5, 0.5, 1], ['rain', 1, 0.5, 1]]]);
    put('gate.wav', Buffer.from('no sound')); put('sky/rain.wav', wav(tone(1.0008, 0.5, 0)));
    r = await ask();
    assert.ok(says(r, /assets\/gate\.wav/, /can't be read/)); assert.ok(!r.hints.some((h) => /neither a \.wav/.test(h.what)), 'once is enough'); assert.ok(r.hints.some((h) => h.where === 'rain' && /doesn't fit/.test(h.what)), JSON.stringify(r.hints)); assert.equal(r.problems.length, 1, JSON.stringify(r.problems));
    r = (await g.orc('check', '--json')).json;
    assert.ok(says(r, /assets\/gate\.wav/, /can't be read/)); assert.equal(r.checks.find((c) => c.name === 'sounds').ok, false);
    // cut off in the middle of a wave, it comes softly; and what nobody names goes online, too
    put('gate.wav', wav(tone(0.5, 0.5, 0).map((v) => v + 0.004))); put('sky/rain.wav', wav(tone(1, 0.5, 0))); put('left/OVER.WAV', wav(tone(0.1)));
    r = (await g.orc('check', '--json')).json;
    assert.deepEqual([r.verdict, r.problems], ['pass', []]); assert.equal(r.unchecked.filter((u) => /whose a sound is/.test(u)).length, 3);
    r = (await g.orc('publish', '--json')).json;
    assert.equal(r.verdict, 'fail'); assert.equal(r.problems.length, 3); assert.ok(r.problems.every((p) => p.where === 'CREDITS.md' && /don't guess/.test(p.fix))); assert.ok(!fs.existsSync(g.file('publish')));
    fs.writeFileSync(g.file('CREDITS.md'), '# Credits\n- `assets/gate.wav`: by numbers\n- assets/sky/: Jo Doe, CC0\n- assets/left/OVER.WAV: Jo Doe, CC0\n');
    r = (await g.orc('publish', '--json')).json;
    assert.equal(r.verdict, 'pass', JSON.stringify(r.problems)); assert.ok(['assets/gate.wav', 'assets/sky/rain.wav'].every((f) => r.firstVisit.files.includes(f)), JSON.stringify(r.firstVisit)); assert.ok(r.unchecked.some((u) => /licences/.test(u)));
  } finally { g.end(); }
});
test('a file has to have a line of its own in CREDITS.md, with something in it', () => {
  const f = ['a.wav'];
  for (const line of ['- assets/a.wav: made by myself', '| `assets/a.wav` | Jo Doe | CC0 |', 'Rain in assets/a.wav. By Jo Doe', 'not my assets/a.wav.bak, but assets/a.wav: by Jo', '- ./assets/a.wav: by Jo', '### assets/a.wav\n\nby Jo Doe, CC0']) assert.deepEqual(nameless(`# x\n${line}\n`, f), [], line);
  for (const line of ['', 'assets/a.wav', '- assets/a.wav:', 'a.wav: by Jo', 'assets/a.wav.mp3: by Jo', 'my assets are by Jo', 'assets/a.wav2: by Jo', 'old/assets/a.wav: by Jo', '../assets/a.wav: by Jo', '### assets/a.wav\n### by Jo', '### assets/a.wav\nunknown', '- assets/a.wav: WHO MADE IT, WHERE FROM, LICENCE', '- assets/a.wav: Jo Doe, https://x.example, LICENCE', '- `assets/a.wav: Jo Doe, LICENCE`.', 'For each file in `assets/`: who made it']) assert.deepEqual(nameless(line, f), f, line);
  assert.deepEqual(nameless(null, f), f);
  for (const no of ['unknown', 'Unknown.', 'not known', 'unclear', 'TODO', 'TBD', 'n/a', 'none', '?', 'source unknown', 'licence unknown', 'author: unknown, source: unknown, licence: unknown', '**unknown**', "I don't know whose it is", 'assets/b.wav', 'assets/b c.mp3, assets/d.wav']) for (const line of [`- assets/a.wav: ${no}`, `| \`assets/a.wav\` | ${no} |`]) assert.deepEqual(nameless(line, ['a.wav', 'b c.mp3']), ['a.wav', 'b c.mp3'], line);
  for (const yes of ['author unknown, CC0', 'by numbers', 'made by myself', 'von mir selbst', 'Jo', '\u592a\u90ce, CC0', 'from freesound.org/s/123', 'assets/b.wav and this one: Jo Doe']) assert.deepEqual(nameless(`- assets/a.wav: ${yes}`, f), [], yes);
  assert.deepEqual(nameless('- assets/steps/: unknown', ['steps/1.wav']), ['steps/1.wav']);
  // a heading takes the line below it, but not one about a file
  const two = ['steps/1.wav', 'steps/2.wav'];
  assert.deepEqual(nameless('## assets/steps/\n- 1.wav: Jo Doe, CC0\n- 2.wav: unknown', two), two); assert.deepEqual(nameless('### assets/a.wav\n- assets/b.wav: Jo Doe, CC0', ['a.wav', 'b.wav']), f);
  assert.deepEqual(nameless('### assets/a.wav\n- B.WAV: Jo Doe, CC0', f), f);
  assert.deepEqual(nameless('## assets/steps/\n- assets/steps/1.wav: Jo Doe, CC0\n- assets/steps/2.wav: unknown', two), ['steps/2.wav']); assert.deepEqual(nameless('## assets/steps/\n- assets/steps/wet/: Jo Doe, CC0', two), two);
  assert.deepEqual(nameless('## assets/steps/\nall by Jo Doe, CC0', two), []); assert.deepEqual(nameless('### assets/a.wav\n- Author: Jo Doe', f), []);
  assert.deepEqual(nameless('- assets/steps/: Jo Doe, CC0', ['steps/1.wav', 'steps/wet/2.wav', 'steps2/1.wav', '1.wav']), ['steps2/1.wav', '1.wav']);
});
test('only files that every browser reads, and only from assets/', () => {
  const of = (file) => readSounds({ has: () => true, text: () => JSON.stringify([{ name: 'a', loops: false, file }]) });
  for (const file of ['a.wav', 'b/c.MP3']) assert.equal(of(file)[0].file, file);
  for (const file of ['a.ogg', '../a.wav', '/a.wav', 'b\\a.wav', 'a', '', 7]) assert.throws(() => of(file), /comes from the file/, String(file));
});
test('a whole buffer is played as it is', async () => {
  const buffer = { length: 9 }, s = new Sounds(SOUNDS, async () => ({ buffer }), { store: null, page: null });
  s.begins(new Set()); await new Promise((d) => setTimeout(d));
  assert.equal(s.buffer('gate'), buffer); assert.equal(s.buffer('gate'), buffer); assert.equal(s.ready.size, 1);
});
test('what is wrong in one channel only is found', () => {
  const good = tone(0.5), cut = tone(0.5, 0.6), late = tone(0.5, 0.5, 0), knock = tone(0.5).map((v) => v + 0.05);
  cut.fill(1, 9000, 9010); late[0] = 0.4;
  assert.ok(measureAll([good, cut]).m.clipped >= 10); assert.ok(measureAll([good, late]).m.begins > 0.3); assert.ok(measureAll([good, knock]).m.offset > 0.04);
  const flip = measureAll([good, good.map((v) => -v)]).m; assert.ok(flip.loud > -12 && flip.peak === 0.5); assert.equal(flip.channels, 2);
  const seam = tone(1, 0.5, 0), torn = tone(1.0008, 0.5, 0); assert.ok(measureAll([seam, torn], true).m.seam > 0.3); assert.ok(measureAll([seam, seam], true).m.seam < 0.03);
});
test('a name and a file that changed places are told so', () => {
  assert.throws(() => readSounds({ has: () => true, text: () => JSON.stringify([{ name: 'gate.wav', loops: false, file: 'gate' }]) }), (e) => /name comes first/.test(e.fix));
});
test('assets/ before a name that is below assets/ already is told', () => {
  const g = game(({ write }) => write('assets/gate.wav', 'x')), r = reader(g.at);
  try { r.read('assets/gate.wav'); assert.match(r.problems()[0].fix, /write "gate\.wav"/); assert.ok(r.read('gate.wav')); } finally { g.end(); }
});
test('a file comes and goes softly where it was cut, and nothing else of it changes', () => {
  const x = Float32Array.from({ length: 1000 }, () => 0.5), y = Float32Array.from({ length: 1000 }, (_, i) => (i === 0 || i === 999 ? 0 : 0.5));
  softened(x); softened(y);
  assert.deepEqual([x[0], x[72], x[500], x[999]], [0, 0.25, 0.5, 0]); assert.deepEqual([y[1], y[998]], [0.5, 0.5]); softened(new Float32Array(0)); softened(new Float32Array(1));
});
test('what a new game writes into CREDITS.md credits nothing', () => {
  const text = fs.readFileSync(path.join(import.meta.dirname, '../lib/new.mjs'), 'utf8').split('What is by others')[1].split('What it began from')[0].replaceAll('\\`', '`');
  assert.deepEqual(nameless(text, ['NAME.wav', 'rain.wav', 'a/b.mp3']), ['NAME.wav', 'rain.wav', 'a/b.mp3']); assert.ok(text.includes('assets/NAME.wav'));
});
test('the advice for a file is something one can do with a file', () => {
  const told = [tone(0.5), new Float32Array(4800), Float32Array.from({ length: 24000 }, (_, i) => Math.sin(2 * Math.PI * 60 * i / RATE) * 0.5), Float32Array.from({ length: 24000 }, (_, i) => Math.sin(2 * Math.PI * 9000 * i / RATE) * 0.5)]
    .flatMap((x) => { const { problems, hints } = judged('a', measure(x), false, 'a.wav'); return [...problems, ...hints]; });
  assert.ok(told.length >= 4); for (const { what, fix } of told) assert.doesNotMatch(fix, /like|body|rough|bright/, what);
});
test('a buffer with nothing in it is no sound', async () => {
  const s = new Sounds(SOUNDS, async () => ({ buffer: { length: 0 } }), { store: null, page: null });
  s.begins(new Set()); await new Promise((d) => setTimeout(d)); assert.equal(s.ready.size, 0);
});
test('a folder of sounds is one thing to do', () => {
  const g = game(({ write }) => { for (let i = 0; i < 60; i++) write(`assets/steps/${i}.wav`, 'x'); for (const f of ['a.wav', 'b.wav', 'c.wav', 'two/1.mp3', 'two/2.mp3']) write(`assets/${f}`, 'x'); });
  try {
    const r = uncredited(g.at); assert.equal(r.length, 6); assert.equal(r.filter((p) => /the 60 sounds in assets\/steps\/ are/.test(p.what) && p.fix.includes('- assets/steps/: WHO')).length, 1);
    fs.writeFileSync(g.file('CREDITS.md'), '- assets/steps/: Jo Doe, CC0\n'); assert.equal(uncredited(g.at).length, 5);
  } finally { g.end(); }
});
test('what is inside a file is told by its first bytes', () => {
  assert.ok(isWavOrMp3(wav(tone(0.01)))); for (const b of ['ID3\x04', '\xff\xfb\x90', '\xff\xf3\x40']) assert.ok(isWavOrMp3(Buffer.from(b, 'latin1')));
  for (const b of ['\xff\xf1\x50', '\xff\xf9\x50', 'OggS\0', 'fLaC', '\0\0\0\x20ftypM4A', 'RIFF1234AVI ', '']) assert.ok(!isWavOrMp3(Buffer.from(b, 'latin1')), b);
});
