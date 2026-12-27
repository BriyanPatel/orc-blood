#!/usr/bin/env bash
# Every starter from nothing to a picture, as an agent would do it. Called by fresh.sh in its bare Linux; works anywhere.
set -euo pipefail
cli="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
orc() { node "$cli/orc.mjs" "$@"; }
[ -d "$cli/../starters" ] || { echo "no starters yet: nothing was tried"; exit 0; }
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
for s in "$cli"/../starters/*/; do
  name="$(basename "$s")"
  [ -f "$s/game/package.blood" ] || continue
  cd "$work"
  echo "== $name"
  orc new "$name" --from "$name"
  cd "$name"
  for p in plays/*.play; do orc play "$p"; done
  orc check
  orc see
  orc see "$(ls plays/*.play | head -1)" --strip 6
  for m in $(ls assets/*.glb 2>/dev/null | head -2); do orc model "$m"; done
  orc publish
done
