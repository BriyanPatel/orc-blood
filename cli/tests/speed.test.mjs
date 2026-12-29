// orc speed: its arithmetic and its refusals. Speed itself is not tested, for that would only say how busy this computer is.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { middle, summary } from '../lib/speed.mjs';
import { game } from './kit.mjs';

const g = game();
after(() => g.end());

test('one window of measuring: pictures a second, the slowest hundredth, the middle of the game\'s own work', () => {
  const between = [...Array(99).fill(10), 50];
  assert.deepEqual(summary({ pictures: 100, seconds: 1.25, between, own: [1, 9, 1.234] }), { perSecond: 80, slowest: 50, own: 1.23 });
  assert.deepEqual(summary({ pictures: 0, seconds: 1, between: [], own: [] }), { perSecond: 0, slowest: 0, own: 0 });
});
test('the middle one is told, and of two the slower', () => {
  const all = [90, 60, 80].map((perSecond) => ({ perSecond }));
  assert.equal(middle(all).perSecond, 80);
  assert.equal(middle(all.slice(0, 2)).perSecond, 60);
  assert.deepEqual(all.map((x) => x.perSecond), [90, 60, 80], 'the list stays as it was');
});
test('wrong options are told before anything is built', async () => {
  for (const [args, what] of [[['a', 'b'], /one play at a time/], [['--size', '20'], /--size is written/], [['--level', 'best'], /low, medium or high/], [['--least', '-3'], /--least is a number/], [['--at', 'soon'], /is no time/]]) {
    const { code, json } = await g.orc('speed', ...args, '--json');
    assert.equal(code, 2);
    assert.match(JSON.stringify(json), what);
  }
});
