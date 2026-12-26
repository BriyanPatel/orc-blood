// orc blood: the compiler's own guide and its search, for reading. Everything that builds or checks goes through the other
// commands, because they set the way round Blood's known mistakes.
import path from 'node:path';
import { inLine } from './line.mjs';
import { findGame } from './project.mjs';
import { stopped } from './say.mjs';
import { runBlood } from './tools.mjs';

export const help = `orc blood guide [TOPIC]        how the language works: std, language, ownership, traps, ... (guide list names all)
orc blood show NAME...         a function or type: its source, --sig for one line, --callers
orc blood map [PATTERN]        what there is, for example: orc blood map --sig 'kit.*'
  Only for reading. orc check, orc see and orc play do the rest.`;
const READ = ['guide', 'show', 'map'];

export async function blood(argv) {
  if (!READ.includes(argv[0])) throw stopped(argv[0] ? `orc doesn't pass on "blood ${argv[0]}"` : 'it does not say what to read', `For reading there are: ${READ.join(', ')}. To check or build, use: orc check`);
  const work = (cwd) => runBlood(argv, { cwd });
  const game = argv[0] === 'guide' ? null : findGame();
  const r = game ? await inLine(game, 'orc blood', () => work(game)) : await work(path.resolve('.'));
  process.stdout.write(r.out);
  process.stderr.write(r.err);
  return { plain: r.code === 0 ? 0 : 1 };
}
