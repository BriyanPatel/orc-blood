#!/usr/bin/env node
// The one command of ORC BLOOD. Every answer is short text, or JSON with --json; the exit code is 0 for pass, 1 for fail
// and 2 when nothing was judged.
import { print } from './lib/say.mjs';

const COMMANDS = {
  doctor: ['is this computer ready?', async () => { const m = await import('./lib/doctor.mjs'); return { run: m.doctor, help: m.help }; }],
  new: ['begin a game from a starter', async () => { const m = await import('./lib/new.mjs'); return { run: m.create, help: m.help }; }],
  check: ['is anything wrong?', async () => { const m = await import('./lib/check.mjs'); return { run: m.check, help: m.help }; }],
  see: ['what does it look like?', async () => { const m = await import('./lib/see.mjs'); return { run: m.see, help: m.help }; }],
  play: ['does it play as it should?', async () => { const m = await import('./lib/play.mjs'); return { run: m.play, help: m.help }; }],
  blood: ['read about the language: guide, show, map', async () => { const m = await import('./lib/blood.mjs'); return { run: m.blood, help: m.help }; }],
};
const [name, ...args] = process.argv.slice(2);
const json = args.includes('--json');
if (!name || name === 'help' || name === '--help' || name === '-h') {
  const about = COMMANDS[args[0]];
  if (about) console.log((await about[1]()).help);
  else console.log(`orc COMMAND [--json]\n${Object.entries(COMMANDS).map(([n, [what]]) => `  ${n.padEnd(8)} ${what}`).join('\n')}\norc help COMMAND says more. Exit code: 0 pass, 1 fail, 2 nothing was judged.`);
  process.exit(0);
}
if (!COMMANDS[name]) {
  process.exit(print(name, { verdict: 'void', problems: [{ what: `there is no command "${name}"`, fix: `It is one of: ${Object.keys(COMMANDS).join(', ')}.` }] }, json));
}
const command = await COMMANDS[name][1]();
if (args.includes('--help') || (name === 'blood' && !args.length)) { console.log(command.help); process.exit(0); }
try {
  const answer = await command.run(args);
  process.exitCode = answer.plain ?? print(name, answer, json);
} catch (e) {
  if (e.name !== 'Stopped') {
    // Not the game's fault and not the caller's.
    process.exitCode = print(name, { verdict: 'void', problems: [{ what: `orc itself broke: ${e.message}`, fix: 'Please report it with these lines.' }], stack: e.stack.split('\n').slice(1, 6).map((l) => l.trim().replace(/\(?(file:\/\/)?\/.*\/cli\//, '(cli/')) }, json);
    if (!json) console.error(e.stack);
  } else process.exitCode = print(name, { verdict: 'void', problems: [{ what: e.message, fix: e.fix, where: e.where }] }, json);
}
