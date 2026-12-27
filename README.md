<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/logo-dark.svg"><img src="docs/readme/logo-light.svg" width="500" alt="ORC BLOOD"></picture>
</p>

<h3 align="center">You say one sentence.<br>Your coding agent builds a small 3D game for the browser.</h3>

<p align="center">
  <a href="https://blood-lang.org/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/made_with-Blood.svg?variant=outline&amp;size=xs&amp;mode=dark&amp;logo=lu:Droplet&amp;logoColor=ff5a52"><img alt="Made with Blood" src="https://shieldcn.dev/badge/made_with-Blood.svg?variant=outline&amp;size=xs&amp;mode=light&amp;logo=lu:Droplet&amp;logoColor=c40d12"></picture></a>
  <a href="https://caniuse.com/webgpu"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/runs_in-the_browser.svg?variant=outline&amp;size=xs&amp;mode=dark&amp;logo=lu:Gamepad2&amp;logoColor=ff5a52"><img alt="Runs in the browser, with WebGPU" src="https://shieldcn.dev/badge/runs_in-the_browser.svg?variant=outline&amp;size=xs&amp;mode=light&amp;logo=lu:Gamepad2&amp;logoColor=c40d12"></picture></a>
  <a href="#from-nothing-to-a-game"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/works_on-Linux_and_Mac.svg?variant=outline&amp;size=xs&amp;mode=dark&amp;logo=lu:Monitor&amp;logoColor=ff5a52"><img alt="Works on Linux and Mac" src="https://shieldcn.dev/badge/works_on-Linux_and_Mac.svg?variant=outline&amp;size=xs&amp;mode=light&amp;logo=lu:Monitor&amp;logoColor=c40d12"></picture></a>
  <a href="#what-doesnt-yet"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/state-early.svg?variant=outline&amp;size=xs&amp;mode=dark&amp;logo=lu:Sprout&amp;logoColor=ff5a52"><img alt="State: early" src="https://shieldcn.dev/badge/state-early.svg?variant=outline&amp;size=xs&amp;mode=light&amp;logo=lu:Sprout&amp;logoColor=c40d12"></picture></a>
  <a href="#licence"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/licence-MIT_or_Apache_2.0.svg?variant=outline&amp;size=xs&amp;mode=dark&amp;logo=lu:Scale&amp;logoColor=ff5a52"><img alt="Licence: MIT or Apache 2.0" src="https://shieldcn.dev/badge/licence-MIT_or_Apache_2.0.svg?variant=outline&amp;size=xs&amp;mode=light&amp;logo=lu:Scale&amp;logoColor=c40d12"></picture></a>
</p>

ORC BLOOD is a game engine for coding agents, written in [Blood](https://blood-lang.org/). Your agent writes the game, looks at pictures of it, plays it and checks it. There is no editor: everything goes through files and one command, `orc`. You play in your browser and say what should be different.

<p align="center">
  <a href="docs/readme/slipstream.webp"><img src="docs/readme/slipstream.webp" width="400" alt="Slipstream: a red spaceship flies through a glowing gate between rocks, with a ringed planet behind them"></a>
  <a href="docs/readme/sun-court.webp"><img src="docs/readme/sun-court.webp" width="400" alt="Sun Court: a fox in a blue coat runs over a tiled court by the sea, between two red beams"></a>
</p>

Two games come with it, for you to play and to build on: **Slipstream**, a ship that flies through 24 gates between rocks, and **Sun Court**, a fox that lights four pads and jumps the beams. `orc see` took both pictures.

## From nothing to a game
You need Linux on x86-64 or a Mac with Apple silicon, Node 22 or newer, and Git.

```sh
git clone https://github.com/TheOrcDev/orc-blood
cd orc-blood
npm install -g ./cli             # makes the command `orc`; keep this folder
orc doctor --install             # fetches 470 MB into one folder of yours
cd ..
orc new my-game --from space     # or: --from arena
orc open my-game                 # play it in your browser, Ctrl+C ends it
```

ORC BLOOD comes from this repo only, not from npm: `npm install -g ./cli` just puts the command on your own computer. It works without that line too: write `node orc-blood/cli/orc.mjs` wherever it says `orc`, or `node cli/orc.mjs` inside the repo.

`orc doctor --install` also tries everything once. If something is missing, it says what, and the command that brings it. To play you need a browser with WebGPU, such as a current Chrome or Edge; without it the page says what to do.

Then start your agent in `my-game` and tell it what the game should become. It finds its rules in `AGENTS.md` there.

## What works
| `orc` | What it does |
|---|---|
| `new` | Begins a game from a starter: `space` is Slipstream, `arena` is Sun Court |
| `check` | Types, files, shaders, sounds, unit tests, and every play that passed once. Says what to do about each mistake, and what it did not check |
| `see` | A picture, a strip of pictures or a film, without a window or a graphics card |
| `play` | Plays written input, the same every time, and says whether what you expect came true |
| `sound` | Makes a game's sounds and measures them: silent, clipped, a tick, a beep. With a sound's name also a picture of it, and a `.wav` for a person to listen to |
| `open` | The game in your own browser, built again when a file changes |
| `model` | Measures a `.glb` model or figure, finds its faults, and shows it from eight sides, and a figure's clips moment by moment |
| `publish` | The finished game as a plain folder with its licences. Asks whose each model, picture, sound and font is. You put it online yourself |
| `doctor` | What is missing on this computer, and brings it |
| `blood` | The guide to the language, for your agent |

Games have models, figures that move by the clips in their file, light and shadows, sounds, text and bars on the screen, walking and jumping, a camera that follows, and simple solids to bump into. The kit makes fourteen sounds by numbers, and a game can bring files of its own, `.wav` or `.mp3`, also for music. Both starters are heard, and M mutes them. `orc help` says more about each command.

## What doesn't, yet
- **How far an agent gets alone, from one sentence to a good game, isn't shown yet.**
- **Speed is hardly measured.** Our tests draw in software and say nothing about it. The only real graphics chip we have tried is in an Apple M4. It drew both games and our figures, and 203 light figures at once at 60 pictures a second. Dense models, weaker chips and Safari are not measured.
- **We have tried it on one Mac only**, that one, with macOS 26. Windows isn't supported.
- **A program can measure sounds, but whether they are beautiful takes ears.**
- There is no gamepad, no touch, no saved games, no open landscape, and nothing that falls and stacks.
- Everything may still change, and Blood itself is young.

## Where to read on
- [docs/first-page.md](docs/first-page.md): what can't be guessed, such as which way is up and ahead
- [docs/blood.md](docs/blood.md): the language, for those who know Rust or TypeScript
- [kit/README.md](kit/README.md): what games are made of, with a whole small game as an example
- [docs/AGENTS.template.md](docs/AGENTS.template.md): the rules that every new game brings along for its agent
- [cli/README.md](cli/README.md): the command itself
- [AGENTS.md](AGENTS.md): for those who want to change the engine

## Licence
Our code is under [MIT](LICENSE-MIT) or [Apache 2.0](LICENSE-APACHE), as you like. You can sell your game and keep it closed. Parts taken from others keep their own licence: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Who made the logo and the pictures here: [docs/readme/CREDITS.md](docs/readme/CREDITS.md).

What you contribute is under both licences too, unless you say otherwise.
