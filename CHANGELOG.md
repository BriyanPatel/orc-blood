# Changes

One number for the whole engine: packages, kit, `orc`, starters and guide. Below 1.0.0 the middle number goes up when something **breaks**, and the last one for everything else.

For agents who bring a game to a newer version: `orc upgrade` in the game's folder shows the parts of this file that the game has not seen. Under **Breaks** stands for each point what it was, what it is now, and what to change in `game/`. Do these one after the other, the oldest version first, and run `orc check` after each.

For those who change the engine: whoever changes something that a game notices writes it under "Unreleased", in the same commit. The parts are **Breaks**, **New** and **Mended**, one line for each thing.

## Unreleased

The first version.

### Breaks
Only for a game begun before the engine had a version (`orc check` says "from before 0.1.0"):
- `step` takes a third thing, what is to be heard. In `game/game.blood`, in `impl kit.Game for Play`, it was `fn step(mut g: Self, i: kit.Input)` and is `fn step(mut g: Self, i: kit.Input, mut s: kit.Sound)`. A game without sounds leaves `s` alone.

### New
- Everything: the kit with figures, light, sound and a camera, the packages below it, the command `orc`, and the starters `space` and `arena`. README.md says what works and what doesn't.
- The engine has a version. `orc --version` and `orc doctor` say it, `orc new` writes it into the game, and `orc check` says how the engine in a game stands to this one.
- `orc upgrade` brings a newer engine into a game. It shows first what would change, runs `orc check` afterwards, and goes back if that fails. For a game from before this version it works too. `AGENTS.md`, `CLAUDE.md` and `GEMINI.md` of such a game stay as they are when they differ, because nobody can say who changed them: the new text lies in `.orc/upgrade/`.
