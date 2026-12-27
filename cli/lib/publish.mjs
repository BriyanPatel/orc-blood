// orc publish: the finished game as a plain folder that any web host takes, with the page of licences, and tried once as a
// visitor finds it. It puts nothing online: that is the user's own step.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game } from '../web/game.js';
import { CLI } from './browser.mjs';
import { judge } from './check.mjs';
import { inLine } from './line.mjs';
import { filesIn, findGame, short } from './project.mjs';
import { options, stopped } from './say.mjs';
import { BLOOD, folderOf } from './tools.mjs';
import { visit } from './visit.mjs';

export const help = `orc publish [--out FOLDER] [--json]
  Checks the game (all of orc check), puts it into the folder publish/ as plain files, and opens it once like a visitor who
  has never been there. A game with a fault is not published.
  In the folder: the page, the game, its assets, and licences.html with everybody whose work is in it. Write into
  CREDITS.md in the game's folder who made the game and what in assets/ is by others: it comes first on that page.
  Nothing is put online. Upload the folder to any web host that has https; no special settings are needed.`;

const html = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MB = (n) => `${(n / 1e6).toFixed(n < 1e6 ? 2 : 1)} MB`;

/** The page of licences. `parts`: [title, text]. */
const licences = (name, parts) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Licences of ${html(name)}</title>
<style>:root { color-scheme: light dark; } body { max-width: 80ch; margin: 0 auto; padding: 24px 16px; font: 16px/1.5 system-ui, sans-serif; } pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; }</style>
<h1>Licences of ${html(name)}</h1>
<p><a href="./">Back to the game</a></p>
<nav><ul>
${parts.map(([title], i) => `<li><a href="#part${i}">${html(title)}</a></li>`).join('\n')}
</ul></nav>
${parts.map(([title, text], i) => `<h2 id="part${i}">${html(title)}</h2>\n<pre>${html(text.trim())}</pre>`).join('\n')}
</html>
`;

function writeFolder(game, to, bytes, about) {
  const put = (f, b) => { fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true }); fs.writeFileSync(path.join(to, f), b); }, web = path.join(CLI, 'web'), hints = [];
  const page = fs.readFileSync(path.join(web, 'index.html'), 'utf8'), named = page.replace(/<title>[^<]*<\/title>/, `<title>${html(about.name)}</title>\n<link rel="license" href="licences.html">\n<link rel="icon" href="data:,">`);
  if (named === page) throw stopped('the page has no title to write the game\'s name into', 'This is a fault of orc. Please report it.');
  for (const f of filesIn(web)) if (f !== 'index.html') put(f, fs.readFileSync(path.join(web, f)));
  put('index.html', named);
  put('game.wasm', bytes);
  const assets = filesIn(path.join(game, 'assets'));
  for (const f of assets) put(`assets/${f}`, fs.readFileSync(path.join(game, 'assets', f)));

  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } }, credits = read(path.join(game, 'CREDITS.md')), engine = (f) => read(path.join(game, 'engine', f)) ?? read(path.join(CLI, '..', f)), blood = (f) => read(path.join(folderOf('blood'), f)), parts = [];
  if (credits) parts.push([`${about.name}: who made it`, credits]);
  else hints.push({ where: 'CREDITS.md', what: `nobody says who made the game${assets.length ? ` and its ${assets.length} files in assets/` : ''}`, fix: 'Write it into CREDITS.md in the game\'s folder, with the licence of everything that is by others. It comes first on the page of licences.' });
  const own = [['The engine, ORC BLOOD: MIT or Apache 2.0, as you like. MIT', engine('LICENSE-MIT')], ['The engine: Apache 2.0', engine('LICENSE-APACHE')], ['What the engine has from others', engine('THIRD-PARTY-NOTICES.md')], [`Blood ${BLOOD}, the language, whose library is in the game: MIT`, blood('LICENSE')], ['What Blood has from others', blood('THIRD-PARTY-NOTICES.md')], ['Unicode\'s tables, in Blood\'s library', blood('UNICODE-LICENSE.txt')]];
  for (const [title, text] of own) { if (!text) throw stopped(`the licence for "${title}" is not to be found`, 'Bring engine/ back from Git, or run: orc doctor --install --again'); parts.push([title, text]); }
  // Packages that Blood fetched. Its own are in its repository and under its licence, above.
  const others = [...(read(path.join(game, 'package.lock')) ?? '').matchAll(/name: "([^"]+)"\s+url: "([^"]+)"/g)].filter((m) => m[2] !== 'https://github.com/anomalyco/blood.git');
  if (others.length) hints.push({ where: 'package.lock', what: `packages of others are in the game: ${others.map((m) => `${m[1]} (${m[2]})`).join(', ')}`, fix: 'Look their licences up and put them into CREDITS.md.' });
  put('licences.html', licences(about.name, parts));
  return hints;
}

/** Nothing of this computer goes along: folders of whoever made it, and the user's name in them. */
function privacy(folder) {
  const problems = [], home = os.homedir(), marks = [home, ...(home.length > 6 ? [home.replaceAll('/', '\\')] : [])], any = /(?:\/home\/|\/Users\/|[A-Za-z]:\\Users\\)[A-Za-z0-9._-]+/;
  for (const f of filesIn(folder)) {
    const text = fs.readFileSync(path.join(folder, f), 'latin1');
    if (marks.some((m) => text.includes(m)) || any.test(text)) problems.push({ where: f, what: 'the name of a folder on somebody\'s computer stands in it', fix: 'Everybody who plays could read it. Take it out of the game, or export the file anew without it.' });
  }
  return problems;
}

/** Puts the new files in place and takes away those that orc wrote the last time and that are gone now. What somebody else
 *  put there stays: a CNAME, a .git folder. index.html comes last, so that a half-copied game is never opened. */
function bringOver(stage, to, files, record) {
  let before = {};
  try { before = JSON.parse(fs.readFileSync(record, 'utf8')); } catch { /* the first time */ }
  const old = before.folder === to ? before.files : [];
  for (const f of old) if (!files.includes(f)) fs.rmSync(path.join(to, f), { force: true });
  for (const f of [...files.filter((x) => x !== 'index.html'), 'index.html']) { fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true }); fs.copyFileSync(path.join(stage, f), path.join(to, f)); }
  fs.writeFileSync(record, JSON.stringify({ folder: to, files }));
  fs.rmSync(stage, { recursive: true, force: true });
  return fs.readdirSync(to, { withFileTypes: true }).map((e) => e.name).filter((f) => !files.some((x) => x === f || x.startsWith(`${f}/`)));
}

export async function publish(argv) {
  const { named, plain } = options(argv, { out: true });
  if (plain.length) throw stopped(`publish takes no "${plain[0]}"`, 'Another folder: orc publish --out FOLDER');
  const game = findGame(), to = path.resolve(named.out ?? path.join(game, 'publish')), stage = path.join(game, '.orc/publish'), record = path.join(game, '.orc/published.json');
  // Only a folder of our own is written into.
  if (fs.existsSync(to) && (!fs.statSync(to).isDirectory() || (fs.readdirSync(to).length && !['index.html', 'game.wasm', 'licences.html'].every((f) => fs.existsSync(path.join(to, f)))))) throw stopped(`${named.out ?? 'publish/'} is there and holds something else`, 'Name another folder with --out, or clear it yourself.');
  if (`${game}${path.sep}`.startsWith(`${to}${path.sep}`)) throw stopped('that is the game\'s own folder', 'Name another one with --out.');
  return inLine(game, 'orc publish', async () => {
    const { answer, made } = await judge(game, false);
    if (answer.verdict !== 'pass') return { ...answer, lines: [...answer.lines, 'Nothing was published: first the game has to be without a fault.'] };
    const { about } = new Game(made.module);
    fs.rmSync(stage, { recursive: true, force: true });
    const hints = writeFolder(game, stage, made.bytes, about), files = filesIn(stage).map((f) => ({ file: f, bytes: fs.statSync(path.join(stage, f)).size })), total = files.reduce((n, f) => n + f.bytes, 0);
    const problems = privacy(stage);
    for (const f of files) if (f.bytes > 25e6) hints.push({ where: f.file, what: `it is ${MB(f.bytes)}`, fix: 'Some hosts take no file over 25 MB. Make it smaller, or ask your host.' });
    if (total > 30e6) hints.push({ where: 'the folder', what: `it is ${MB(total)}`, fix: 'Whoever plays has to wait for it. Smaller pictures and models help most.' });
    const seen = problems.length ? null : await visit(stage, about.actions.flatMap((a) => a.keys.slice(0, 1)).slice(0, 8));
    if (seen) problems.push(...seen.problems);
    const lines = [...answer.lines];
    if (problems.length) return { verdict: 'fail', checks: answer.checks, problems, hints, lines: [...lines, 'Nothing was published.'] };
    const kept = bringOver(stage, to, files.map((f) => f.file), record);
    const shown = named.out ?? short(game, to);
    if (kept.length) lines.push(`Left as they were, because orc didn't write them: ${kept.slice(0, 5).join(', ')}${kept.length > 5 ? `, and ${kept.length - 5} more` : ''}`);
    lines.push(`${shown}/: ${files.length} files, ${MB(total)}; a visitor's first visit asks for ${MB(seen.bytes)}, and the first picture was there`, 'Nothing is online yet. Upload this folder to any web host with https; it needs no settings.');
    return { verdict: 'pass', folder: shown, name: about.name, files, bytes: total, ...(kept.length && { leftAlone: kept }), firstVisit: { bytes: seen.bytes, files: seen.asked }, checks: answer.checks, problems: [], hints, unchecked: [...answer.unchecked, 'your web host itself: open the address once when it is there'], lines };
  });
}
