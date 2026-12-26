// Puts thing.wgsl and sky.wgsl into shader.blood, because Blood can't read files into a program. With --check it only
// looks whether that was done.
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname, to = path.join(here, 'shader.blood');
const [thing, sky] = ['thing.wgsl', 'sky.wgsl'].map((f) => fs.readFileSync(path.join(here, f), 'utf8'));
const shared = (s) => s.slice(s.indexOf('struct Frame'), s.indexOf('// ==='));
const stop = (why) => { console.error(why); process.exit(1); };
if (shared(thing) !== shared(sky)) stop('The parts of thing.wgsl and sky.wgsl above the line of === differ. Make them the same.');
if ((thing + sky).includes('"#')) stop('A shader has "# in it, which ends a text in Blood. Write it another way.');
const text = `/// Made by make-shader.mjs from thing.wgsl and sky.wgsl. Change those, not this one.
namespace plain

pub const THING_WGSL: str = r#"${thing}"#
pub const SKY_WGSL: str = r#"${sky}"#
`;
if (!process.argv.includes('--check')) fs.writeFileSync(to, text);
else if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== text) stop('kit/plain/shader.blood is older than its .wgsl files. Run: node kit/plain/make-shader.mjs');
