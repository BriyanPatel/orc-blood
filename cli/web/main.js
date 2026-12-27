// The start page of every game: ?seed=7, ?level=low|medium|high. With ?tool it does nothing by itself, and `orc see`
// steps and draws the game through `window.orc`.
import { Game, STEPS } from './game.js';
import { Host } from './host.js';
import { LEVELS, Player } from './play.js';
import { Words } from './words.js';

const canvas = document.querySelector('canvas'), stopped = document.querySelector('#stop');
const params = new URLSearchParams(location.search), tool = params.has('tool');
const problems = [];
let running = true, workers = [];

function note(p) { if (problems.length < 50 && !problems.some((q) => q.kind === p.kind && q.text === p.text && q.line === p.line)) { problems.push(p); if (!tool) console.error(p.text); } }      // a visitor's browser keeps it, and orc publish reads it there
/** Ends the game with a sentence for whoever plays. */
function stop(title, text) {
  if (!running) return;
  running = false;
  for (const w of workers) w.terminate();
  if (document.pointerLockElement) document.exitPointerLock();
  stopped.hidden = false;
  stopped.querySelector('h1').textContent = title;
  stopped.querySelector('p').textContent = text;
}

async function open() {
  const no = (text) => Object.assign(new Error(text), { kind: 'card' });
  if (!isSecureContext) throw no('Browsers draw such games only from a safe address: one that begins with https, or 127.0.0.1 on your own computer. Open the game under such an address.');
  if (!navigator.gpu) throw no('This browser can’t draw the game: it has no WebGPU. Open the same address in a current Chrome or Edge, or on a Mac in Safari 26 or newer.');
  const adapter = await navigator.gpu.requestAdapter(tool ? { forceFallbackAdapter: true } : { powerPreference: 'high-performance' });
  if (!adapter) throw no(`Your browser finds no graphics card that it may use. First: in its settings, turn hardware acceleration (also called graphics acceleration) on, and start it again.${/Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) ? ' On Linux, Chrome also needs this: open chrome://flags, set “Unsafe WebGPU Support” and “Vulkan” to Enabled, and start it again.' : ''} If that doesn’t help, bring the graphics driver up to date.`);
  const device = await adapter.requestDevice();
  const answer = await fetch('game.wasm');
  if (!answer.ok) throw Object.assign(new Error('The game itself could not be loaded.'), { kind: 'file' });
  const module = await WebAssembly.compile(await answer.arrayBuffer());
  const level = LEVELS[params.get('level')] ?? 1, seed = /^\d+$/.test(params.get('seed') ?? '') ? BigInt(params.get('seed')) : 1n;
  const game = new Game(module, { seed, level });
  document.title = game.about.name;
  const host = new Host(device, canvas, note);
  device.lost.then(({ message, reason }) => { if (reason !== 'destroyed') { note({ kind: 'card', text: `the graphics card was lost: ${message}` }); stop('The graphics card stopped responding', 'Reload the page to go on.'); } });
  return { game, host, module, words: new Words(document.querySelector('#words')) };
}
async function file(path) {
  const answer = await fetch(`assets/${path.split('/').map(encodeURIComponent).join('/')}`).catch(() => null);
  if (answer?.ok) return new Uint8Array(await answer.arrayBuffer());
  note({ kind: 'file', text: `assets/${path} didn't come` });
  return null;
}

/** A phone or a tablet without a mouse has most likely no keys either. It says so before the game begins and runs its
 *  battery down. Whoever has a keyboard all the same presses a key, and a tap goes on to look. */
async function keyboard({ actions }) {
  const byKeys = actions.some((a) => a.keys.length && !a.keys.some((k) => k.startsWith('Mouse')));
  if (!byKeys || !matchMedia('(any-pointer: coarse)').matches || matchMedia('(any-pointer: fine)').matches) return;
  stopped.hidden = false;
  stopped.querySelector('h1').textContent = 'This game needs a keyboard';
  stopped.querySelector('p').textContent = 'Open the same address on a computer to play it. If you have a keyboard here, press any key. To look at it without playing, tap the screen.';
  await new Promise((done) => { for (const e of ['keydown', 'click']) addEventListener(e, done, { once: true }); });
  if (running) stopped.hidden = true;      // meanwhile the card may be lost, and that has to stay on the page
}

const PAUSE = 1500;      // milliseconds between two pictures
/** For whoever plays: the game's steps follow the clock here, and only here. */
function live({ game, host, module, words }) {
  const keys = new Set(), taps = new Set(), { actions, mouse } = game.about;
  const known = new Set(actions.flatMap((a) => a.keys));
  const look = [0, 0], point = [0, 0];
  let wheel = 0;
  const down = (code) => { keys.add(code); taps.add(code); }, up = (code) => keys.delete(code), none = () => { keys.clear(); taps.clear(); };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !known.has(e.code)) return;
    e.preventDefault();
    if (!e.repeat) down(e.code);
  });
  addEventListener('keyup', (e) => up(e.code));
  addEventListener('blur', none);
  addEventListener('pointerup', (e) => up(`Mouse${e.button}`));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    // The first click only takes the mouse.
    if (mouse === 'look' && document.pointerLockElement !== canvas) { Promise.resolve(canvas.requestPointerLock()).catch(() => {}); return; }
    down(`Mouse${e.button}`);
  });
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas) { look[0] += e.movementX * 0.0022; look[1] -= e.movementY * 0.0022; }
    point[0] = e.clientX / innerWidth * 2 - 1;
    point[1] = 1 - e.clientY / innerHeight * 2;
  });
  addEventListener('wheel', (e) => { wheel -= Math.max(-1, Math.min(1, e.deltaY / [100, 3, 1][e.deltaMode])); }, { passive: true });

  const wrong = (e) => { console.error(e); note({ kind: 'game', text: e.message }); stop('The game stopped', `${e.message} Reload the page to start again.`); };
  if (game.i.has('orc_job')) workers = Array.from({ length: Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) }, () => {
    const w = new Worker('worker.js', { type: 'module' });
    w.postMessage({ module });
    w.busy = 0;
    w.onmessage = ({ data }) => { w.busy -= 1; if (data.error) wrong(Error(data.error)); else if (running) game.jobDone(data.result); };
    w.onerror = (e) => wrong(Error(e.message || 'a background worker failed'));
    return w;
  });
  const background = () => {
    for (const { i, path } of game.wants()) file(path).then((b) => { if (running) game.give(i, b); }).catch(wrong);
    for (;;) {
      const free = workers.filter((w) => w.busy < 2).sort((a, b) => a.busy - b.busy)[0], job = free && game.job();
      if (!job) return;
      free.busy += 1;
      free.postMessage({ job }, [job.buffer]);
    }
  };
  let last = null, owed = 0;
  // Whoever names a level gets that one, fixed. Else the game may choose by how long its pictures really take.
  const tells = game.i.has('orc_took') && !Object.hasOwn(LEVELS, params.get('level') ?? '');
  let work = 0, waiting = false, paused = false, pauses = 0;
  document.addEventListener('visibilitychange', () => { paused = true; pauses += 1; work = 0; });
  const measure = (between) => {
    if (!waiting) {
      const from = performance.now(), before = pauses, done = () => { waiting = false; };
      waiting = true;
      host.device.queue.onSubmittedWorkDone().then(() => { if (before === pauses) work = performance.now() - from; }, () => {}).then(done);
    }
    // A pause says nothing about this computer: a hidden page, or one that stood still because the computer slept or the
    // window was dragged.
    if (between >= PAUSE) { pauses += 1; work = 0; }
    if (between > 0 && between < PAUSE && !paused && !document.hidden) { window.orcTook = { between, work }; if (tells) game.took(between, work); }
    if (!document.hidden) paused = false;
  };
  const frame = (now) => {
    if (!running) return;
    try {
      // After a pause the game goes on where it was, it doesn't run after the clock.
      owed = Math.min(owed + (last === null ? 0 : (now - last) / 1000 * STEPS), 6);
      const between = last === null ? 0 : now - last;
      last = now;
      while (owed >= 1) {
        let held = 0;
        actions.forEach((a, k) => { if (a.keys.some((c) => keys.has(c) || taps.has(c))) held |= 1 << k; });
        const bound = mouse === 'look' ? { look: [...look], point: [0, 0] } : { look: [0, 0], point: mouse === 'point' ? [...point] : [0, 0] };
        game.step({ held, ...bound, wheel });
        taps.clear();
        look.fill(0);
        wheel = 0;
        owed -= 1;
      }
      background();
      const why = game.problem();
      if (why) throw Error(why);
      const scale = Math.min(devicePixelRatio || 1, 2), width = Math.max(1, Math.round(innerWidth * scale)), height = Math.max(1, Math.round(innerHeight * scale));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      host.run(game.draw(width, height, owed));
      measure(between);
      words.show(game.words(), innerWidth, innerHeight);
    } catch (e) { return wrong(e); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** For the tools: everything happens when it is asked for, and nothing by the clock. */
function driven({ game, host, words, module }) {
  const settle = () => game.settle(file);
  return {
    about: game.about,
    problems,
    /** Plays on for `n` steps at most: { gone, over, judged }. */
    start(play) { this.player = new Player(game, play); },
    /** The same from the beginning, in a new game. */
    again(play) { game.free(); game = new Game(module, play); this.player = new Player(game, play); },
    look(...a) { game.look(...a); },
    async go(n) {
      let gone = 0, over = false;
      for (await settle(); gone < n; gone++, await settle()) if (!this.player?.next()) { if (this.player) { over = true; break; } game.step(); }
      return { gone, over, judged: this.player?.judged ?? [] };
    },
    async draw() {
      const width = canvas.width = innerWidth, height = canvas.height = innerHeight;
      const drawn = host.run(game.draw(width, height, 1));
      words.show(game.words(), width, height);
      await document.fonts.ready;      // a font comes only once a word uses it
      await host.done();
      return { step: game.steps, camera: game.camera(), drawn: { ...drawn, words: words.place.childElementCount, width, height }, numbers: game.numbers(), problem: game.problem() };
    },
  };
}

const plain = (e) => ({ kind: e.kind ?? (e.name === 'StreamError' ? 'stream' : 'game'), text: e.message, fix: e.fix, line: e.line });
if (tool) {
  // Errors leave here as plain objects: a thrown one would lose what to do about it.
  const safe = (work) => async (...a) => { try { return { ok: await work(...a) }; } catch (e) { return { wrong: plain(e) }; } };
  window.orc = open().then(driven).then((o) => ({ ok: true, about: o.about, problems, start: safe(async (p) => o.start({ ...p, seed: BigInt(p.seed) })), go: safe((n) => o.go(n)), draw: safe(() => o.draw()), look: safe(async (...a) => o.look(...a)), again: safe(async (p) => o.again({ ...p, seed: BigInt(p.seed) })) }), (e) => ({ ok: false, wrong: plain(e), problems }));
} else open().then(async (o) => { await keyboard(o.game.about); live(o); }).catch((e) => { note(plain(e)); stop('This game can’t start here', e.message); });
