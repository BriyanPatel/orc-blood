# What a game exports

The start page, `orc see`, `orc play` and `orc check` can run any game that exports these functions. Contract version **1**. This file is the one place where it is written down.

**The game never sees a clock.** The host calls `orc_step` sixty times for each second of game time, and drawing changes nothing. So the same seed and the same input give the same numbers and the same picture.

A game is one WebAssembly module without imports:

```sh
blood build game --release --emit cdylib --target wasm32-unknown-unknown -o game.wasm    # orc does this for you
```

Blood drops the `@export`s of a fetched package, so they stand in a small entry file in the game's own package, `game/web.blood`. `orc new` brings it.

## How the calls work

- `h` is the game: a `std.hot` box, `u64` in Blood and `BigInt` in JavaScript.
- A slice is two arguments: where it begins and how many items it has.
- A function with `out` returns the full length. If that is more than `out` holds, nothing was written and nothing was used up; the host calls again with more room.
- A trap (overflow, a bad index) ends the game. The tools report the step and the input that led to it.

## Every game has these

| Export | What |
|---|---|
| `orc_abi() -> u32` | `1`, the version of this contract |
| `orc_about(out: [u8]) -> u32` | JSON, see below: the game's name, its actions and what the mouse does |
| `orc_new(seed: u64, level: u32) -> u64` | A new game. `level` is the picture quality: 0 low, 1 medium, 2 high |
| `orc_step(h, held: u32, look_x: f32, look_y: f32, point_x: f32, point_y: f32, wheel: f32)` | One step of 1/60 second |
| `orc_draw(h, width: u32, height: u32, between: f32)` | Writes the commands for one picture. `between`, 0 to 1, is how far the screen is from the last step but one to the last one; the tools always give 1 |
| `orc_commands(h, out: [u8]) -> u32` | The command stream, with the codes of `commands.blood` in the engine's package `render` |
| `orc_clear(h)` | Empties the stream. The host calls it once it has played it |
| `orc_numbers(h, out: [u8]) -> u32` | What the game says about itself, see below |
| `orc_camera(h, out: [f32]) -> u32` | 11 numbers: eye x y z, ahead x y z (length 1), up x y z, the lens up and down in radians, the near distance. The free camera while one is set |
| `orc_problem(h, out: [u8]) -> u32` | Why the game can't go on, in a sentence. Nothing while it can |
| `orc_free(h)` | Ends the game and gives its memory back |

### Actions

```json
{"name": "Three Moons", "mouse": "none", "actions": [{"name": "thrust", "keys": ["Space", "KeyW"]}, {"name": "restart", "keys": ["KeyR"]}]}
```

- Up to 24 actions. Bit `i` of `held` is on while action `i` is held. A tap shorter than a step is held for one step. What is newly pressed the game finds out itself, from the step before.
- `keys` are the browser's `KeyboardEvent.code`, or `Mouse0`, `Mouse1`, `Mouse2` for the mouse's buttons. The page uses the keys, written plays use the names.
- `mouse`: `none`; `look`, then the page takes the mouse and `look_x`, `look_y` are the radians it turned in this step, right and up; `point`, then `point_x`, `point_y` are where it is, -1 to 1, right and up.
- `wheel` is in notches, up is positive.
- Starting again is an action of the game, so that a written play can test it.

### Numbers

One `name value` a line, always in the same order:

```
state playing
score 3
ship.x 12.5
```

- The first line is `state`, one of `playing`, `won`, `lost`, `menu`.
- Names are letters, digits, `_` and `.`. Values are numbers with at most four decimals, never with an exponent, or `true`, `false` or one word.
- A number that is infinite or none at all goes to `orc_problem`.

### Pictures

The stream's shaders are WGSL, with the entry points `vs` and `fs`.

## A game may have these

The tools look whether they are there.

| Export | What |
|---|---|
| `orc_auto(h, out: [f32]) -> u32` | What the game's own simple player would do next: 6 numbers, the arguments of `orc_step` in their order. `orc play --auto` hands them to `orc_step` |
| `orc_free_camera(h, x, y, z, to_x, to_y, to_z, lens: f32)` | Draws from there until it is called with `lens` 0. The lens is in radians, up and down, as in `orc_camera`. Only for looking: it never changes the numbers |
| `orc_took(h, between: f32, work: f32)` | How long pictures really take, told by the page once a picture: milliseconds since the picture before, and milliseconds from handing a picture to the graphics card until it was done (the latest one known, 0 before the first). The game may make its picture cheaper or richer by it, never its numbers. Not told after a pause (a hidden page, or 1500 milliseconds and more between two pictures), and not when the address names a `?level=`. Of the tools only `orc play` calls it, in its second run, to see that the numbers stay the same |
| `orc_words(h, out: [u8]) -> u32` | Text and boxes on top of the picture, see below |
| `orc_want(h, i: u32, out: [u8]) -> u32` | The path of the `i`-th file it needs, below `assets/`; nothing when there are no more. It may ask at any time. The page holds the first step and the first picture back until all it asks for at once has been answered and its jobs are done. When nothing at all arrives for 20 seconds, it begins with what is there |
| `orc_file(h, i: u32, ok: u32, bytes: [u8])` | That file. `ok` is 0 when it didn't come. In the tools it comes before the next step |
| `orc_job(h, out: [u8]) -> u32` | Work for another thread, one job at a time; nothing when there is none |
| `orc_run_job(job: [u8], out: [u8]) -> u32` | Does it. Called in an instance that knows nothing of the game |
| `orc_job_done(h, result: [u8])` | Its result. In the tools: at once, in order, before the next step |

Sound is not in version 1.

### Text and boxes

UTF-8, one thing a line, drawn in this order, later ones on top:

```
box  CORNER X Y W H ROUND RRGGBBAA
text CORNER X Y SIZE RRGGBBAA the words, to the end of the line
```

- `CORNER` is `tl t tr l c r bl b br`: top left, top middle, and so on to bottom right.
- All lengths are in hundredths of the picture's shorter side, never in pixels.
- `X` and `Y` go inwards from that corner or edge; from a middle they go right and down. The same point of the box or text is put there: `tr` puts its top right corner, `c` its middle.
- `SIZE` is the height of the line. Colours are sRGB with alpha.
- The page sets them as plain text, never as HTML.

## A game's folder

```
workspace.blood    the compiler's version and the members
game/              the package `game`: package.blood, game.blood, web.blood (the exports)
engine/            copies of the engine's packages; `orc new` puts them there, nobody edits them
assets/            files the game asks for
plays/             written plays, one FILE.play each
AGENTS.md
```

A starter in this repository is the same without `engine/`.
