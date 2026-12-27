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

Slipstream uses Node 22.2 or newer for the PNG checksums. The panels in `panels.mjs` are
separate high-resolution Bloodshot models in texel units. `relief.mjs` samples their front
faces and bakes the colour, OpenGL normal and packed surface maps into the game models.
The red channel holds occlusion, green holds roughness and blue holds metallic. The game
never loads the high-resolution meshes.

For the near rock, `shale.mjs` takes two samples of the same radial surface. An 80 by 48
grid carries the silhouette and large fractures. A 768 by 768 bake carries the small
chips, dust and ore. Bloodshot repeats the last meridian so that the texture wraps.

The gas giant has fixed lighting. The planet and rings cast shadows on each other in
`giant.mjs`, baked for a sun at (0.96, 0.53, -0.16) and an axial tilt of 0.40 radians
around X followed by 0.29 around Z. Rebuild the maps if the light or tilt changes.

The belt uses six sculpts. Reserve Shale and Breccia for the closest passes,
Slate and Flint for the middle distance, Basalt and Schist for the far belt
(480 and 396 triangles). Cinder is a 20-triangle fragment for particle fields.
