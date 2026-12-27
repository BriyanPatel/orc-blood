// orc see: what the game looks like, without a window and without a graphics card, and in numbers why it looks like that.
import fs from 'node:fs';
import path from 'node:path';
import { STEPS } from '../web/game.js';
import { LEVELS, longest, steps as readSteps } from '../web/play.js';
import { inLine } from './line.mjs';
import { badLines, loadPlay } from './play.mjs';
import { build, findGame, short } from './project.mjs';
import { options, stopped, tell } from './say.mjs';
import { Stage } from './stage.mjs';
import { webm } from './webm.mjs';

export const help = `orc see [PLAY] [--at TIME] [--from X,Y,Z --to X,Y,Z [--lens DEGREES]] [--size 1280x720] [--no-words] [--out FILE] [--json]
orc see [PLAY] --strip 12 [--at TIME] [--for TIME]   so many pictures on one sheet, from the beginning to the end
orc see [PLAY] --film [--at TIME] [--for TIME]       a film without sound, 30 pictures a second (.webm)
  One picture after the play has ended, or at the time --at. Without a play nobody touches the keys, and it is taken after 1s.
  A strip or a film begins at --at and is --for long: --strip 12 --at 7.6s --for 1s shows how feet go.
  --from, --to   a free camera there that looks there; without them the player's own eyes
  --no-words     leaves out what the game writes over its picture
  --seed N, --level low|medium|high          only without a play; a play says them itself
  Pictures go to .orc/see/ in the game's folder. --json tells the camera, what was drawn, the game's numbers and every error.
  It is drawn in software: good for looks and errors, and it says nothing about speed.`;

const place = (word, name) => {
  const v = (word ?? '').split(',').map(Number);
  if (v.length !== 3 || v.some((x) => !Number.isFinite(x)) || word.split(',').some((x) => !x.trim())) throw stopped(`--${name} ${word} is no place`, `Write three numbers in metres: --${name} 0,2,8`);
  return v;
};
const round = (x) => Math.round(x * 1000) / 1000;
const triple = (v) => v.map(round).join(', ');

/** Why there may be nothing to see. */
export function emptiness(seen, look) {
  const { camera: c, drawn: d } = seen;
  if (d.draws && look.colours > 1) return null;
  const base = `${d.words ? 'without the words on top ' : ''}the whole picture is one colour, ${look.most}`;
  if (!d.draws) return { what: 'the game drew nothing, only the background', fix: 'orc_draw wrote no draw command. Look whether it waits for something, such as a file, or whether its list of things is empty.' };
  return { what: `${base}, though ${d.triangles} triangles were drawn`, fix: `They are not where the camera looks: it is at ${triple(c.eye)} and looks along ${triple(c.ahead)}. Or they are behind the near distance (${round(c.near)}), seen from the back (front faces are counter-clockwise), have the same colour as the background, or the depth is the wrong way round (it is reversed: clear to 0, compare Greater). A free camera helps: orc see --from 0,20,30 --to 0,0,0` };
}

export async function see(argv) {
  const { named, plain } = options(argv, { at: true, from: true, to: true, lens: true, size: true, out: true, strip: true, film: false, for: true, seed: true, level: true, 'no-words': false });
  const game = findGame();
  if (plain.length > 1) throw stopped('orc see looks at one play at a time', 'Name only one.');
  if (named.strip !== undefined && named.film) throw stopped('--strip and --film don\'t go together', 'Use one of them.');
  const many = named.strip !== undefined || named.film, time = (k) => (named[k] === undefined ? null : /^0+(\.0+)?s?$/.test(named[k]) ? 0 : readSteps(named[k]) ?? (() => { throw stopped(`--${k} ${named[k]} is no time`, 'Write steps, such as 60, or seconds, such as 1.5s.'); })());
  const count = named.strip === undefined ? 0 : Number(named.strip);
  if (named.strip !== undefined && !(Number.isInteger(count) && count >= 2 && count <= 60)) throw stopped('--strip needs a number from 2 to 60', 'For example: --strip 12');
  if (!many && named.for !== undefined) throw stopped('--for is for a strip or a film', 'Use --at TIME to say when the picture is taken.');
  if (time('for') === 0) throw stopped('--for has to be longer than nothing', 'For example: --for 1s');
  const size = /^(\d+)x(\d+)$/.exec(named.size ?? (named.film ? '640x360' : many ? '480x270' : '1280x720'))?.slice(1).map(Number);
  if (!size || size.some((n) => n < 64 || n > 4096)) throw stopped('--size is written as 1280x720, from 64 to 4096', 'For example: --size 640x360');
  if (!!named.from !== !!named.to) throw stopped('--from and --to go together', 'Say where the camera is and what it looks at: --from 0,20,30 --to 0,0,0');
  const eye = named.from && [place(named.from, 'from'), place(named.to, 'to'), Number(named.lens ?? 60)];
  if (eye && !(eye[2] > 0 && eye[2] < 180)) throw stopped('--lens is an angle between 0 and 180 degrees', 'For example: --lens 60');
  const play = plain.length ? loadPlay(game, plain[0]) : null;
  if (play && (named.seed !== undefined || named.level !== undefined)) throw stopped('a play says its own seed and level', 'Write them into its first lines: seed 7');
  if (named.level !== undefined && !(named.level in LEVELS)) throw stopped('a level is low, medium or high', 'For example: --level low');
  if (named.seed !== undefined && !/^\d+$/.test(named.seed)) throw stopped('a seed is a whole number', 'For example: --seed 7');
  if (play?.wrong.length) return { verdict: 'fail', problems: badLines(play), lines: [] };

  return inLine(game, 'orc see', async () => {
    const { bytes, module, problems } = await build(game);
    if (!module) return { verdict: 'fail', problems, lines: ['The game doesn\'t build, so there is nothing to see.'] };
    const [width, height] = size, seed = play?.seed ?? BigInt(named.seed ?? 1), level = play ? Object.keys(LEVELS)[play.level] : named.level ?? 'medium';
    const stage = await Stage.open(game, bytes, { width, height, seed, level });
    try { return await look(stage, { game, play, eye, width, height, count, film: named.film, plain: named['no-words'], at: time('at'), long: time('for'), out: named.out }); } finally { await stage.close(); }
  });
}

async function look(stage, { game, play, eye, width, height, count, film, plain, at, long, out }) {
  const taken = [], lines = [], empties = [];
  let last = null, step = 0, over = false, judged = [];
  const finish = async (more = {}) => {
    const problems = [...await stage.problems(), ...(more.problems ?? [])];
    return { verdict: problems.length ? 'fail' : 'pass', ...more, ...(play && { expected: judged }), problems, lines };
  };
  const go = async (n) => {
    const r = await stage.do('go', n);
    if (!r) return false;
    step += r.gone;
    over = r.over;
    judged = r.judged;
    return true;
  };
  const take = async () => {
    last = await stage.do('draw');
    if (!last) return null;
    if (last.problem) stage.found.push({ kind: 'game', text: `the game says: ${last.problem}` });
    return plain ? stage.bare() : stage.picture();
  };
  if (!stage.stands) return finish();
  if (play && !await stage.do('start', { seed: String(play.seed), level: play.level, orders: play.orders })) return finish();
  if (eye && !await stage.do('look', ...eye)) return finish();
  const folder = path.join(game, '.orc/see'), file = out ? path.resolve(out) : path.join(folder, film ? 'film.webm' : count ? 'strip.png' : 'picture.png');
  fs.mkdirSync(path.dirname(file), { recursive: true });

  let png = null, look = null;
  if (!film && !count) {
    const until = at ?? (play ? Infinity : STEPS);
    // In pieces, so that a long play doesn't look like one that hangs.
    while (step < until && !over) if (!await go(Math.min(300, until - step))) return finish();
    png = await take();
    if (!png) return finish();
    fs.writeFileSync(file, png);
    look = await stage.colours(plain ? png : await stage.bare());
  } else {
    // How long it is shows only at its end: a play may wait for something. So a strip takes too many and drops some.
    const begin = at ?? 0, most = Math.min(begin + (long ?? Infinity), play ? longest(play) : begin + 5 * STEPS);
    const reel = film ? await stage.film({ width, height, rate: STEPS / 2 }) : null;
    let whole = most, expected = null;
    if (count && play) {
      // First without pictures, to learn how long it really is.
      while (!over && step < most) if (!await go(Math.min(300, most - step))) return finish();
      whole = step;
      expected = judged;      // the second time ends before the lines after the last step
      if (!await stage.do('again', { seed: String(play.seed), level: play.level, orders: play.orders })) return finish();
      if (eye && !await stage.do('look', ...eye)) return finish();
      [step, over] = [0, false];
    }
    // The first one is the beginning and the last one the very end.
    const stops = count ? [...new Set(Array.from({ length: count }, (_, i) => Math.round(begin + i * (whole - begin) / (count - 1))))] : null, blank = [];
    if (!await go(0)) return finish();      // files come before the first picture too
    while (step < begin && !over) if (!await go(Math.min(300, begin - step))) return finish();
    if (begin && over) throw stopped(`the play is over after ${(step / STEPS).toFixed(2)}s, and --at is ${(begin / STEPS).toFixed(2)}s`, 'Begin earlier.');
    for (let n = 0; ; n++) {
      png = await take();
      if (!png) return finish();
      // A film's pictures are too many to look at each one's colours; whether anything was drawn is known of all.
      if (count || !last.drawn.draws) { const e = emptiness(last, count ? await stage.colours(plain ? png : await stage.bare()) : { colours: 1, most: '' }); if (e) blank.push({ step, ...e }); }
      if (reel) await reel.add(png); else taken.push({ png, step, label: `${step}  ${(step / STEPS).toFixed(2)}s  ${last.numbers.state}` });
      if (film && n % 150 === 149) tell(`${n + 1} pictures`);
      if (count ? n === stops.length - 1 : over || step >= most) break;
      if (!await go(count ? stops[n + 1] - step : Math.min(2, most - step))) return finish();
    }
    if (expected) judged = expected;
    look = await stage.colours(plain ? png : await stage.bare());
    if (blank.length) empties.push({ where: `${blank.length} of the pictures, first after ${blank[0].step} steps`, what: blank[0].what, fix: blank[0].fix });
    if (reel) {
      const pictures = await reel.end();
      fs.writeFileSync(file, webm(pictures, { width, height, long: pictures.length * 2000 / STEPS }));
      taken.length = pictures.length;
    } else fs.writeFileSync(file, await stage.sheet(taken, { width, height, columns: Math.min(taken.length, Math.ceil(Math.sqrt(taken.length))) }));
  }
  const empty = empties.length ? null : emptiness(last, look), { camera, drawn, numbers } = last, name = short(game, file);
  lines.push(`${name}: ${film || count ? `${taken.length} pictures of ` : ''}${width} x ${height}, ${(film || count) && at ? `from step ${at} (${(at / STEPS).toFixed(2)}s) on, ` : ''}${film || count ? 'the last one ' : ''}after ${step} steps (${(step / STEPS).toFixed(2)}s)`);
  lines.push(`camera at ${triple(camera.eye)}, looks along ${triple(camera.ahead)}, lens ${round(camera.lens)} degrees`);
  lines.push(`drawn: ${drawn.triangles} triangles in ${drawn.draws} draws and ${drawn.passes} passes, ${drawn.words} words and boxes; ${look.colours} colours without the words, ${Math.round(look.share * 100)}% of it is ${look.most}`);
  lines.push(`numbers: ${Object.entries(numbers).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const missed = judged.filter((j) => !j.ok);
  if (missed.length) lines.push(`On the way ${missed.length} expected things did not come true; orc play says which.`);
  return finish({ file: name, step, seconds: round(step / STEPS), width, height, pictures: film || count ? taken.length : 1, camera, drawn, look, numbers, problems: empty ? [{ where: `the picture after ${step} steps`, ...empty }] : empties, drawnIn: 'software' });
}
