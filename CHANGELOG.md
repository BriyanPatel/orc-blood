# Changes

One number for the whole engine: packages, kit, `orc`, starters and guide. Below 1.0.0 the middle number goes up when something **breaks**, and the last one for everything else.

For agents who bring a game to a newer version: `orc upgrade` in the game's folder shows the parts of this file that the game has not seen. Under **Breaks** stands for each point what it was, what it is now, and what to change in `game/`. Do these one after the other, the oldest version first, and run `orc check` after each.

For those who change the engine: whoever changes something that a game notices writes it under "Unreleased", in the same commit. The parts are **Breaks**, **New** and **Mended**, one line for each thing.

## Unreleased

The first version.

### Breaks
Only for a game begun before the engine had a version (`orc check` says "from before 0.1.0"):
- `step` takes a third thing, what is to be heard. In `game/game.blood`, in `impl kit.Game for Play`, it was `fn step(mut g: Self, i: kit.Input)` and is `fn step(mut g: Self, i: kit.Input, mut s: kit.Sound)`. A game without sounds leaves `s` alone.
- The folder `assets/engine/` belongs to the engine. A game could have files of its own in it, and now `orc check` refuses that and nothing in it is loaded. Give the folder another name, and change that name wherever `game/` asks for the files.

### New
- Everything: the kit with figures, light, sound and a camera, the packages below it, the command `orc`, and the starters `space` and `arena`. README.md says what works and what doesn't.
- The engine has a version. `orc --version` and `orc doctor` say it, `orc new` writes it into the game, and `orc check` says how the engine in a game stands to this one.
- `orc upgrade` brings a newer engine into a game. It shows first what would change, runs `orc check` afterwards, and goes back if that fails. For a game from before this version it works too. `AGENTS.md`, `CLAUDE.md` and `GEMINI.md` of such a game stay as they are when they differ, because nobody can say who changed them: the new text lies in `.orc/upgrade/`.

### Mended
- A file that only the first picture asks for is there in the first picture that a player sees; it used to come some moments later. The page still waits 20 seconds at most for one that doesn't come.
- `orc see` draws a picture again when that picture itself was the first to ask for a file.
- `orc play` and `orc check` also notice a missing file that only the very last picture of a play asks for. A play that passed before can fail for that: put the file there, or take its name out of the game.
