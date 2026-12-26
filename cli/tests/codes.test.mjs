// The page's host and the package `render` name the same commands by the same numbers. Needs no tools.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { COMPARE, FORMATS, NAMES, SHAPES } from '../web/host.js';

const text = fs.readFileSync(path.join(import.meta.dirname, '../../packages/render/commands.blood'), 'utf8');
const table = (fn) => [...new RegExp(`fn ${fn}\\([^)]*\\) -> u32 \\{([\\s\\S]*?)\\n?\\}\\s*\\}?\\n`).exec(text)[1].matchAll(/\.(\w+) => (\d+)/g)].map((m) => [m[1].toLowerCase(), Number(m[2])]);

test('commands', () => {
  const codes = [...text.matchAll(/const OP_(\w+): u32 = (\d+)/g)].map((m) => [Number(m[2]), m[1].toLowerCase()]);
  assert.ok(codes.length > 20);
  assert.deepEqual(codes, NAMES.map((n, i) => [i, n]).filter((x) => x?.[1]));
});
test('texture formats, comparisons and vertex shapes', () => {
  const gpu = { screen: null, rgba8: 'rgba8unorm', rgba8srgb: 'rgba8unorm-srgb', rgba16float: 'rgba16float', depth32: 'depth32float', r8: 'r8unorm', rg16float: 'rg16float', r16float: 'r16float' };
  assert.deepEqual(table('format_code').map(([n, i]) => [i, gpu[n]]), FORMATS.map((f, i) => [i, f]));
  assert.deepEqual(table('compare_code').map(([n]) => n), COMPARE.map((c) => c.replace('-', '')));
  assert.deepEqual(table('attr_code').map(([n]) => n), SHAPES.map((s) => s.replace('float', 'f').replace('uint32', 'u32').replace('uint8', 'u8')));
});
