# Remaking the models

The games use the finished files in their own `assets/` folders. Only the modeller needs Bloodshot.

Use a separate checkout of [Bloodshot](https://github.com/anomalyco/bloodshot) at
`ee299a0ba59cfd6c7579005c0f724c6f5e64d5a6` with its packages installed and Blood 0.0.23.
Copy `forge.blood` into `src/examples/studies/foundry/` there. In that checkout run
`blood build bloodshot.forge.main -o target/forge`. Only geometry and GLB export run on the CPU.

From this repository run `node starters/art/space.mjs "$BLOODSHOT/target/forge"` with
`BLOODSHOT` set to the other checkout. Repeat with `arena.mjs` for Sun Court. This overwrites the matching models.

The recipes give dimensions in metres. The three angles are pitch, yaw and roll in radians,
applied in that order. Each finish is an sRGB hex colour followed by roughness, metallic
and emission. Parts sharing a finish share a mesh. The builder passes these numbers to
Bloodshot in a temporary binary file, removes identity matrices and can add linear vertex
colours. It embeds no external artwork.
