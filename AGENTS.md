# ORC BLOOD: for agents

**Once per checkout:** `git config core.hooksPath .githooks`, and commit with GitHub's hidden address (`...@users.noreply.github.com`).

**Everything here will be public one day, history too.** So a mistake can't be mended with a later commit. The guard runs before every commit and in CI:
```sh
node tools/guard.mjs                 # the whole history: files, messages, addresses
node tools/guard.mjs --built FOLDER  # a finished game, before it goes anywhere
node tools/guard-test.mjs            # the guard itself, with things it has to refuse
```
- Never go round it with `--no-verify`. If it is wrong, mend it and add the case to `guard-test.mjs`.
- It never prints a private word, only where one is. The list lies outside the repo: `~/.config/orc-blood/private-words.txt`.
- Pictures, models, sounds and other files that aren't text need a line in `tools/files.json` with where they come from and their licence.
- A part made by others needs its notice in `THIRD-PARTY-NOTICES.md` in the same commit.

Commit small, with explicit paths. Another model than the author's reviews.
