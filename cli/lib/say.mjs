// How every command answers: short text or --json, and an exit code that says pass, fail or doesn't count.
//
// An answer is { verdict, lines, problems, unchecked, ...what the command found }:
//   verdict    'pass', 'fail', or 'void': nothing was judged (a wrong command line, a missing tool, a play that expects nothing)
//   lines      the text for people and agents, without the problems. Not in --json
//   problems   [{ what, where?, fix }]: what is wrong, where it is, what to do
//   hints      the same for what may be meant so; they change no verdict
//   unchecked  sentences: what nobody looked at. Only pass or fail need them
export const CODES = { pass: 0, fail: 1, void: 2 };

/** Ends a command without a verdict: something it needs isn't there, or it was called wrongly. */
export class Stopped extends Error {
  constructor(what, fix, where) { super(what); this.name = 'Stopped'; this.fix = fix; this.where = where; }
}
export const stopped = (what, fix, where) => new Stopped(what, fix, where);

export function print(command, answer, json) {
  const { verdict, lines = [], problems = [], hints = [], unchecked = [], ...more } = answer;
  if (json) process.stdout.write(`${JSON.stringify({ command, verdict, exit: CODES[verdict], problems, ...(hints.length && { hints }), ...(unchecked.length && { unchecked }), ...more }, null, 1)}\n`);
  else {
    const out = [...lines];
    for (const p of problems) out.push(`WRONG  ${p.where ? `${p.where}: ` : ''}${p.what}`, `       Do: ${p.fix}`);
    for (const p of hints) out.push(`LOOK   ${p.where ? `${p.where}: ` : ''}${p.what}`, `       If it isn't meant so: ${p.fix}`);
    if (unchecked.length) out.push('Not checked:', ...unchecked.map((u) => `  - ${u}`));
    out.push({ pass: 'PASS', fail: `FAIL, ${problems.length === 1 ? '1 problem' : `${problems.length} problems`}`, void: 'DOESN\'T COUNT, nothing was judged' }[verdict]);
    process.stdout.write(`${out.join('\n')}\n`);
  }
  return CODES[verdict];
}

/** News while it works, on standard error, so that --json stays clean. */
export const tell = (line) => process.stderr.write(`${line}\n`);

/** Reads `--name value`, `--name=value` and `--name`. `known`: { name: true for a value, false for a switch, 'many' for a list of values }. */
export function options(argv, known) {
  const named = {}, plain = [];
  const all = { json: false, help: false, ...known };
  for (let i = 0; i < argv.length; i++) {
    if (/^-[a-z]/i.test(argv[i])) throw stopped(`there is no ${argv[i]} here`, 'Options have two lines before their name. See: orc help');
    if (!argv[i].startsWith('--')) { plain.push(argv[i]); continue; }
    const [name, ...given] = argv[i].slice(2).split('=');
    if (!Object.hasOwn(all, name)) throw stopped(`there is no --${name} here`, `It knows ${Object.keys(all).map((n) => `--${n}`).join(', ')}.`);
    if (!all[name]) { if (given.length) throw stopped(`--${name} takes no value`, `Write only --${name}.`); named[name] = true; continue; }
    // A value may begin with a minus, as in --from -3,2,5, but not with two.
    const value = given.length ? given.join('=') : argv[++i];
    if (!value || (!given.length && value.startsWith('--'))) throw stopped(`--${name} needs a value`, 'See: orc help');
    if (all[name] === 'many') (named[name] ??= []).push(value); else named[name] = value;
  }
  return { named, plain };
}
