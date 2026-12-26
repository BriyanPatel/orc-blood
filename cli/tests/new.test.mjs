// orc new with a made-up engine of two packages, one inside the other. Needs no tools.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

const at = fs.mkdtempSync(path.join(os.tmpdir(), 'orc-new-')), repo = path.join(at, 'engine'), put = (f, t) => { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), t); };
after(() => fs.rmSync(at, { recursive: true }));
put('kit/package.blood', '/// Dep { name: "nothing" } in a remark\nPackage { name: "kit", caps: [] }');
put('kit/vec.blood', 'namespace kit');
put('kit/plain/package.blood', 'Package { name: "plain", deps: [Dep { name: "kit" }] }');
put('kit/plain/a.wgsl', '// a');
put('kit/vec_tests.blood', 'namespace kit');
put('kit/example/build.sh', '');
put('kit/example/game/package.blood', 'Package { name: "game" }');
put('packages/other/package.blood', 'Package { name: "other" }');
put('starters/tiny/game/package.blood', 'Package { name: "game", caps: [], deps: [Dep { name: "plain" }] }');
put('starters/tiny/plays/win.play', 'expect state = won');
put('starters/lost/game/package.blood', 'Package { name: "game", deps: [Dep { name: "gone" }] }');
put('LICENSE-MIT', 'MIT');
put('docs/AGENTS.template.md', '# AGENTS.md\n\nRules');
put('docs/blood.md', 'traps');
const orc = (...args) => { const r = spawnSync(process.execPath, [path.join(import.meta.dirname, '../orc.mjs'), 'new', ...args, '--json'], { cwd: at, encoding: 'utf8', env: { ...process.env, ORC_REPO: repo } }); return { code: r.status, json: JSON.parse(r.stdout) }; };

test('a new game has the starter, the packages it needs and theirs, sums and AGENTS.md', () => {
  const { code, json } = orc('my-game', '--from', 'tiny'), read = (f) => fs.readFileSync(path.join(at, 'my-game', f), 'utf8');
  assert.equal(code, 0, JSON.stringify(json));
  assert.deepEqual(json.engine, ['kit', 'plain']);
  const all = fs.readdirSync(path.join(at, 'my-game'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(path.join(at, 'my-game'), path.join(e.parentPath, e.name))).sort();
  assert.deepEqual(all, ['.gitignore', 'AGENTS.md', 'engine/LICENSE-MIT', 'engine/docs/blood.md', 'engine/kit/package.blood', 'engine/kit/vec.blood', 'engine/plain/a.wgsl', 'engine/plain/package.blood', 'engine/sums.json', 'game/package.blood', 'plays/win.play', 'workspace.blood']);
  assert.match(read('workspace.blood'), /members: \["game", "engine\/kit", "engine\/plain"\]/);
  assert.match(read('AGENTS.md'), /^# my-game: for agents/);
  assert.equal(Object.keys(JSON.parse(read('engine/sums.json')).files).length, 6);
});

test('it never writes over something, and names what there is', () => {
  fs.mkdirSync(path.join(at, 'full'));
  fs.writeFileSync(path.join(at, 'full/a'), '');
  for (const [args, what] of [[['full', '--from', 'tiny'], /not empty/], [['x'], /which starter/], [['x', '--from', 'big'], /no starter big/], [['--from', 'tiny'], /one name/], [['x', '--from', 'lost'], /needs the package gone/]]) {
    const { code, json } = orc(...args);
    assert.equal(code, 2);
    assert.match(json.problems[0].what, what);
    assert.ok(json.problems[0].fix);
  }
  assert.ok(!fs.existsSync(path.join(at, 'x')));
});
