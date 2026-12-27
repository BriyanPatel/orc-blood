# ORC BLOOD engine

A game engine for coding agents, written in [Blood](https://blood-lang.org/). You say in a sentence what you want; your agent writes the game, looks at pictures of it, plays it and checks it. There is no editor: everything goes through files and one command, `orc`.

It makes small 3D games for one player that run in the browser.

## From nothing to a game
You need Linux on x86-64 or a Mac with Apple silicon, Node 22 or newer, and Git.

```sh
git clone https://github.com/TheOrcDev/orc-blood && cd orc-blood
npm install -g ./cli                 # makes the command `orc`; keep this folder. npm comes with Node
orc doctor --install                 # fetches 470 MB into one folder of yours, and tries everything once
cd .. && orc new my-game --from space
orc open my-game                     # play it in your browser, Ctrl+C ends it
```

If npm may not write there, leave its line out and write `node cli/orc.mjs` with this folder's path wherever it says `orc`.

If something is missing, `orc doctor` says what, and the command that brings it. To play you need a browser with WebGPU, such as a current Chrome or Edge; without it the page says what to do.

Then start your agent in `my-game` and tell it what the game should become. It finds its rules in `AGENTS.md` there.

## What works
| | |
|---|---|
| `orc new` | Begins a game from a starter: `space`, a ship that flies through gates, or `arena`, a court with a moving beam |
| `orc check` | Types, files, shaders, sounds, unit tests, and every play that passed once. Says what to do about each mistake, and what it did not check |
| `orc see` | A picture, a strip of pictures or a film, without a window or a graphics card |
| `orc play` | Plays written input, the same every time, and says whether what you expect came true |
| `orc sound` | Makes a game's sounds and measures them: silent, clipped, a tick, a beep. With a sound's name also a picture of it, and a `.wav` for a person to listen to |
| `orc open` | The game in your own browser, built again when a file changes |
| `orc model` | Measures a `.glb` model or figure, finds its faults, and shows it from eight sides, and a figure's clips moment by moment |
| `orc publish` | The finished game as a plain folder with its licences. You put it online yourself |

Games have models, figures that move by the clips in their file, light and shadows, text and bars on the screen, walking and jumping, a camera that follows, and simple solids to bump into. `orc help` says more about each command.

## What doesn't, yet
- **How far an agent gets alone, from one sentence to a good game, isn't shown yet.**
- **Speed is not measured.** Our tests draw in software and say nothing about it. No real graphics card has drawn a figure yet.
- **It has run on one Mac only**, with an Apple M4 and macOS 26. Windows isn't supported.
- **The starters are silent.** The kit makes fourteen sounds by numbers, and a game asks for them by name; it can also bring files of its own, .wav or .mp3. A program can measure them, but whether they are beautiful takes ears.
- There is no music, no gamepad, no touch, no saved games, no open landscape, and nothing that falls and stacks.
- Everything may still change, and Blood itself is young.

## Where to read on
- [docs/first-page.md](docs/first-page.md): what can't be guessed, such as which way is up and ahead
- [docs/blood.md](docs/blood.md): the language, for those who know Rust or TypeScript
- [kit/README.md](kit/README.md): what games are made of, with a whole small game as an example
- [docs/AGENTS.template.md](docs/AGENTS.template.md): the rules that every new game brings along for its agent
- [cli/README.md](cli/README.md): the command itself

## Licence
Our code is under [MIT](LICENSE-MIT) or [Apache 2.0](LICENSE-APACHE), as you like. You can sell your game and keep it closed. Parts taken from others keep their own licence: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

What you contribute is under both licences too, unless you say otherwise.
