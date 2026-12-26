# ORC BLOOD: for agents

**Once per checkout:** `git config core.hooksPath .githooks`, and commit with GitHub's hidden address (`...@users.noreply.github.com`).

**Everything here will be public one day, history too.** So a mistake can't be mended with a later commit. The guard runs on your own computer, in Git's hooks: before every commit, on every message, and over everything before a push. We use no GitHub Actions, so nothing looks again after that:
```sh
node tools/guard.mjs                 # all branches and tags, every commit and file
node tools/guard.mjs --built FOLDER  # a finished game, before it goes anywhere
node tools/guard-test.mjs            # the guard itself, with things it has to refuse
```
- Never go round it with `--no-verify`. If it is wrong, mend it and add the case to `guard-test.mjs`.
- It never prints a private word, only where one is. The list lies outside the repo: `~/.config/orc-blood/private-words.txt`.
- Pictures, models, sounds and other files that aren't text need a line in `tools/files.json`: `"from": "made here"` or who made it, and a licence from the list in `tools/guard.mjs`.
- It can't see what is drawn in a picture, spoken in a sound, or written in base64. Look yourself.
- A part made by others needs its notice with the file's path in `THIRD-PARTY-NOTICES.md` in the same commit.

## Engine packages
`packages/` holds copies. Until the switch the engine is changed in the game it comes from, and only `tools/copy-packages.mjs` writes here. The hooks refuse a change by hand; if you need one, ask the engine's thread. `basis` has places, changes to the ground, exact maths and XXH3; `texture` unpacks PNG and JPEG for the graphics card; `model` reads .glb files, poses them and mixes their movements. `render` writes the command stream that both hosts play, and has vectors and the camera. More come one by one.

Commit small, with explicit paths. Another model than the author's reviews.
