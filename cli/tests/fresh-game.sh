#!/usr/bin/env bash
# Every starter from nothing to a picture, as an agent would do it. Called by fresh.sh in its bare Linux; works anywhere.
set -euo pipefail
cli="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
orc() { node "$cli/orc.mjs" "$@"; }
[ -d "$cli/../starters" ] || { echo "no starters yet: nothing was tried"; exit 0; }
work="$(mktemp -d)"
# With what Blood kept for these games, which would stay for ever.
trap 'node --input-type=module -e "import { pathToFileURL } from \"node:url\"; const [, cache, work] = process.argv; (await import(pathToFileURL(cache))).throwAway(work);" "$cli/lib/cache.mjs" "$work" || rm -rf "$work"' EXIT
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
  # as a person plays it: the address answers, and Ctrl+C ends it with 0
  node "$cli/orc.mjs" open --json >"$work/open.json" 2>/dev/null & at=$!
  for _ in $(seq 100); do grep -q '"url"' "$work/open.json" && break; sleep 0.2; done
  node -e 'fetch(JSON.parse(require("fs").readFileSync(process.argv[1])).url).then((r) => { console.log("orc open answers", r.status); process.exit(r.status === 200 ? 0 : 1); })' "$work/open.json"
  kill -INT $at; wait $at
done
