// Puts the .wgsl files into shader.blood, because Blood can't read files into a program: sky.wgsl becomes SKY_WGSL. With
// --check it only looks whether that was done.
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname, to = path.join(here, 'shader.blood');
const stop = (why) => { console.error(why); process.exit(1); };
const files = fs.readdirSync(here).filter((f) => f.endsWith('.wgsl')).sort();
let text = '/// Made by make-shader.mjs from the .wgsl files. Change those, not this one.\nnamespace plain\n';
let shared = null;
for (const f of files) {
  const wgsl = fs.readFileSync(path.join(here, f), 'utf8');
  if (wgsl.includes('"#')) stop(`${f} has "# in it, which ends a text in Blood. Write it another way.`);
  if (wgsl.includes('struct Frame')) {
    const part = wgsl.slice(wgsl.indexOf('struct Frame'), wgsl.indexOf('// ==='));
    shared ??= { f, part };
    if (part !== shared.part) stop(`The parts of ${f} and ${shared.f} above the line of === differ. Make them the same.`);
  }
  text += `\npub const ${f.replace('.wgsl', '').toUpperCase()}_WGSL: str = r#"${wgsl}"#\n`;
}
if (!process.argv.includes('--check')) fs.writeFileSync(to, text);
else if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== text) stop('kit/plain/shader.blood is older than the .wgsl files. Run: node kit/plain/make-shader.mjs');
