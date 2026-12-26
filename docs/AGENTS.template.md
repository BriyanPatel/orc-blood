# AGENTS.md

This is an **ORC BLOOD** game written in **Blood 0.0.23** (browser WebGPU, single-player 3D).

## Commands

Run everything through `orc` — never invoke `blood` directly in parallel (two Blood runs in one folder cancel each other, `blood` is not on `PATH`, and `orc` sets the wasm32 workarounds).

```sh
orc doctor                               # check Blood 0.0.23, clang, wasm-ld, browser
orc check [--quick] [--json]             # full check, or --quick (types and rules in 1-2 s)
orc see [play] [--strip 12] [--json]     # shot, strip, or film -> .orc/see/{picture.png,strip.png,film.webm}
orc see --from 0,20,30 --to 0,0,0        # free camera shot (never changes game numbers)
orc play plays/<name>.play [--watch a,b] # run a written play, check expect lines, watch numbers
orc play --auto [--json]                 # drive the game via orc_auto
orc blood guide [std|language|traps]     # read Blood's built-in guide
orc blood map --sig 'kit.*'              # list signatures in a package or module
orc blood show NAME                      # inspect a symbol's docs, signature, or callers
```

- Every `orc` command prints short text by default or `--json`. Exit codes: `0` pass, `1` fail, `2` not counted (bad flags, missing tool, or play with no `expect`).
- `orc check` always ends by listing what it did **not** check. Never report "done" without looking at a picture (`orc see`) and running a play (`orc play`).
- Keep passing plays in `plays/*.play`: `orc check` re-runs kept plays so earlier behavior cannot regress silently.

## Folder layout

- `workspace.blood` — pinned Blood version and workspace members.
- `game/` — your game code (`package.blood`, `game.blood`, and `web.blood` for `@export`s).
- `engine/` — vendored engine packages and `engine/docs/` copied by `orc new`. **Do not edit `engine/`.**
- `assets/` — files loaded through `orc_want` / `orc_file`.
- `plays/` — deterministic `.play` scripts.

## Non-obvious rules

1. **Blood is not Rust or TypeScript.** Read `engine/docs/blood.md` and use `orc blood guide|map|show` before guessing syntax:
   - No `use`/`import`, no `::` (use `.`), no `let mut` (`let` is mutable), no `as` casts (use `.to_f32()`, `.to_u64()`), no `usize`, no `/* */` comments, no `if let` (use `is` or `let ... else`), no `dyn`.
   - Repeat `mut` and `move` at free-function call sites (`step(mut g, move x)`). Dot receiver `mut` is automatic.
   - Methods are `Type.name(x: Type, ...)`; `self` is reserved.
   - Enum values require `.Variant` or `Enum.Variant` (never bare `Some(x)` / `None`).
   - Derive `Copy`, never derive or implement `Clone` (`.clone()` is built in).
   - Return type goes before `needs { ... }` and `fails { ... }`.
2. **Never read a clock.** `orc_step` runs at fixed `1/60` s. Seed all randomness from `orc_new(seed, level)`. `orc_draw` must not mutate game state.
3. **Keep `@export`s in `game/web.blood`.** Blood drops `@export` functions from dependency packages.
4. **Report state and trouble cleanly.** In `orc_numbers`, put `state` first (`playing`, `won`, `lost`, `menu`). Never emit `NaN` or infinity in numbers; report fatal errors through `orc_problem`. Make restart a normal game action so plays can test win, loss, and restart.
5. **Never position HUD in pixels.** In `orc_words`, anchor boxes and text to corners/edges (`tl..br`) in hundredths of `min(width, height)`.
6. **Diagnose black frames first.** Run `orc see --json` to read shader/GPU errors, missing files, camera pose, and draw count before guessing.
7. **Check conventions before placing meshes or lights.** Read `engine/docs/first-page.md` for axes, units, winding, depth, and colour space.
8. **Software rendering is for looks only.** Headless software WebGPU verifies pixels and errors; never use it for frame-time benchmarks.
