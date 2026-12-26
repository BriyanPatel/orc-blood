#!/usr/bin/env bash
# Puts the example together as the folder of a game (cli/CONTRACT.md) in build/example, and builds it for the browser.
# BLOOD names the pinned compiler; without it, tools/blood.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
blood="$(realpath "${BLOOD:-tools/blood}")"
node kit/plain/make-shader.mjs --check
to=build/example
rm -rf "$to"
mkdir -p "$to/engine"
cp -r kit/example/game kit/example/plays "$to/"
# without its own folders: they are packages and an example
mkdir "$to/engine/kit" && cp kit/*.blood "$to/engine/kit/"
cp -r kit/plain packages/render packages/model "$to/engine/"
rm "$to"/engine/*/*_tests.blood
cat >"$to/workspace.blood" <<'W'
Workspace {
    toolchain: "0.0.23"
    members: ["game", "engine/*"]
}
W
cd "$to"
BLOOD_CPU=-mno-simd128 "$blood" build game --release --emit cdylib --target wasm32-unknown-unknown -o game.wasm
echo "Built $to/game.wasm, $(wc -c <game.wasm) bytes"
