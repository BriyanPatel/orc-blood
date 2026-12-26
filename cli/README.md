# orc

The one command of ORC BLOOD. It is written in Node, without packages from outside except Playwright, which brings the browser that draws in software.

```sh
node cli/orc.mjs doctor --install    # once: brings Blood, clang and the linker, and the browser
npm link ./cli                       # once, if you like: then it is just `orc`
orc help
```

Every command answers in short text, or in JSON with `--json`. The exit code is 0 for pass, 1 for fail, and 2 when nothing was judged. Each problem says what is wrong, where, and what to do.

| Where | What |
|---|---|
| `CONTRACT.md` | What a game exports so that this command and the page can run it |
| `orc.mjs`, `lib/` | The commands |
| `web/` | The page of every game, and what plays its drawing commands. `game.js` and `play.js` run in Node too |
| `tests/` | `npm test --prefix cli`; `tests/fresh.sh` tries everything on a bare Linux |

What it brings lies in `~/.local/share/orc-blood` (or `ORC_HOME`), pinned by SHA-256 in `lib/tools.mjs`. Linux on x86-64 and Macs with Apple silicon.
