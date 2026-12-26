# kit: what small games are made of

**What can't be guessed:**
- **Metres**, seconds, radians. `kit.degrees(30.0)` turns degrees into radians; only a camera's `lens` is given in degrees.
- **Up is +y, ahead is -z, right is +x.** Yaw 0 looks ahead, and a positive yaw turns to the left.
- **Triangles run against the clock** seen from their front. The back isn't drawn.
- **A step is 1/60 s, always** (`kit.STEP`). A game never sees a clock. Chance comes from `kit.dice(seed, "name")`. So the same seed and the same keys give the same game.
- Sizes are whole sizes: `kit.block(middle, size)`. Only a radius is a half.
- Blood has no `+` for structs: `a.plus(b)`, `a.minus(b)`, `a.times(2.0)`.

Everything in `kit` is plain numbers: no graphics, files or network (`caps: []`). `kit/plain` paints; games don't call it.

| File | What | In short |
|---|---|---|
| `vec.blood` | Places, directions, turns | `kit.vec3(0.0, 1.0, -5.0)`, `kit.way_of(yaw, tilt)`, `kit.turn_about(axis, angle)` |
| `solid.blood` | Ball, block and cylinder; touching, distance, rays | `coin.touches(hero.body())`, `kit.ray(eye, way).first(level, 50.0)` |
| `zone.blood` | Places that notice who comes and goes | `finish.look(0, hero.body()) == .Entered` |
| `walk.blood` | Walking and jumping with forgiveness, riding on what moves | `hero.step(want, i.pressed(JUMP), i.holds(JUMP), level)` |
| `camera.blood` | A camera that stands, and one that follows | `eye.step(hero.at, i.now.look_x, i.now.look_y, level)` |
| `mesh.blood` | Box, ball, cylinder, plane, and own shapes, as triangles | `m.quad(a, b, c, d)` |
| `picture.blood` | What one picture shows | `p.solid(level[0], kit.rgb(0x6F9A57))` |
| `words.blood` | Text, boxes and bars fixed to corners, never to pixels | `p.words.text(.TopLeft, 3.0, 3.0, 5.0, white, "Coins 2")` |
| `color.blood`, `dice.blood` | Colours, chance with a name | `kit.rgb(0xFFC928)`, `kit.dice(seed, "stones")` |
| `game.blood` | What a game is: the trait `kit.Game` | see below |

Each file begins with a short example.

## A game
A struct called `Play` that implements `kit.Game`: `about`, `meshes`, `start`, `step`, `draw`, `state`, `numbers`, `auto`. A whole one, with a lift, a turning wheel and a player of its own that wins: [`example/game/game.blood`](example/game/game.blood). `web.blood` beside it holds the exports for the page and the tools ([cli/CONTRACT.md](../cli/CONTRACT.md)); copy it as it is.

- **Move the solids first, then the walker, then the camera.** Keep the order of the list from step to step: the walker remembers by number what it stands on, and goes along with it.
- **`draw` begins with an empty picture every time** and can't change the game.
- **The walker is a ball** of radius 0.4 m that stands on its feet. It rolls over small edges by itself and doesn't feel a ceiling higher than 0.8 m.
- Jump forgiveness: a press counts up to 6 steps after an edge and 7 before landing (`hero.steer.late_steps`, `early_steps`). Letting go early makes a small hop.
- `kit.walls(13.0, 13.0, 2.4, 0.3)` is four walls round a room of that size inside; `kit.room` has the floor too, first in the list.
- **Text has size 4 or more**, 5 for what counts: 4 is 14 pixels in a picture 360 high. Few words, numbers first.
- `glow: 1.0` shines in its own colour. `haze` is how far one sees; 0 is for ever. In space: `stars: 1.0`, dark `sky` and `horizon`, `shade` near 0.1.

## Not in it
Things that fall and stack, tilted ground (only cylinders and balls slope), shadows, gamepad, touch, sound. The small picture has no soft edges.

## Checks
```sh
blood test kit && blood test plain     # with the pinned compiler
node kit/plain/make-shader.mjs --check
kit/example/build.sh                   # puts the example together as a game's folder and builds it for the browser
node kit/example/play.mjs              # after it: plays it without a screen, and reads every drawing command;
                                       # with --write FILE.play it puts down what its own player pressed
```

## Looks
A game fills `kit.Picture` and never paints. What it gets without asking: light that may be brighter than white and a tone curve that brings it to the screen, glow around whatever is bright, smooth edges. So leave out painted shadows and stand-in lights, and don't fill large surfaces with full-strength or pure white colours: `0xE9E4D8` looks better than `0xFFFFFF`.

**Models.** Name them in `about`: `kit.about("Slipstream").model("ship.glb").model("ring.glb")`, files below `assets/`, and draw them with `p.add(kit.Thing { shape: .Model(0), at, turn })`. `color` tints a model, `size` stretches it. A file that is missing or broken stops the game with its name.
- Metres, +y up, **front to -z**, the origin where the game puts it: the feet of a figure, the middle of a ship. glTF 2.0 in one `.glb`, triangles with indices and normals.
- One file is one stiff thing. What moves by itself, such as a wheel, is a file of its own with its pivot in the origin.
- Materials with colour, metal, roughness and emission; colours in the corners multiply the material's. Emission 1 in the file is 4 here, so it glows.
- Refused with a reason: node matrices, compressed meshes, cameras, lights, every extension but `KHR_materials_specular`. Bones and clips are read and not used.
- As a rule up to 15,000 triangles for the hero, 3,000 for a thing, 500 for what stands there a hundred times, 150,000 in a picture. All copies of one model are one draw.

**Surfaces** of a thing without a file: `glow` (1 is as bright as white in the sun, from 3 on it spills over), `rough` (0 a mirror, 1 chalk) and `metal`. In a model `glow` is for its glowing parts: 0 as made, 1 twice as bright, -1 off.

**Sparks, smoke, dust, trails:** `p.burst`, `p.stream`, `p.trail`, `p.motes` in `effects.blood`. They are worked out from an age or from `p.time` and a named seed, so there is nothing to keep, and the rules can't depend on them.

**Light and air:** `sun`, `sun_color`, `sky`, `horizon`, `shade`, `haze`, `stars`, `clouds`, `nebula`, `exposure`, `bloom`, and `p.lamp(at, color, reach, bright)`.

**Not painted yet,** though the names are there and do no harm: `rough` and `metal`, `casts`, lamps, sprites, clouds, nebula, pictures inside a `.glb`.
