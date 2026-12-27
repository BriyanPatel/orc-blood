# kit: what small games are made of

**What can't be guessed:**
- **Metres**, seconds, radians. `kit.degrees(30.0)` turns degrees into radians. Only two things take degrees: the lens of `kit.camera(from, to, 50.0)` and `Follow.lens`. The field `Camera.lens` itself is in radians.
- **Up is +y, ahead is -z, right is +x.** Yaw 0 looks ahead, and a positive yaw turns to the left.
- **Triangles run against the clock** seen from their front. The back isn't drawn.
- **A step is 1/60 s, always** (`kit.STEP`). A game never sees a clock. Chance comes from `kit.dice(seed, "name")`. So the same seed and the same keys give the same game.
- Sizes are whole sizes: `kit.block(middle, size)`. Only a radius is a half.
- Blood has no `+` for structs: `a.plus(b)`, `a.minus(b)`, `a.times(2.0)`.

Everything in `kit` is plain numbers: no graphics, files or network (`caps: []`). `kit/plain` paints; games don't call it.

| File | What | In short |
|---|---|---|
| `vec.blood` | Places, directions, turns | `kit.vec3(0.0, 1.0, -5.0)`, `kit.way_of(yaw, tilt)`, `kit.turn_about(axis, angle)` |
| `solid.blood` | Ball, block and cylinder; touching, distance, rays, and balls that fly | `coin.touches(hero.body())`, `kit.ray(eye, way).first(level, 50.0)`, `kit.ray(shot, way).first_ball(0.1, level, 0.5)` |
| `zone.blood` | Places that notice who comes and goes | `finish.look(0, hero.body()) == .Entered` |
| `walk.blood` | Walking and jumping with forgiveness, riding on what moves | `hero.step(want, i.pressed(JUMP), i.holds(JUMP), level)` |
| `camera.blood` | A camera that stands, and one that follows | `kit.follow(hero.at, level)`, `eye.step(hero.at, i.now.look_x, i.now.look_y, level)` |
| `mesh.blood` | Box, ball, cylinder, plane, and own shapes, as triangles | `m.quad(a, b, c, d)` |
| `picture.blood` | What one picture shows | `p.solid(level[0], kit.rgb(0x6F9A57))` |
| `words.blood` | Text, boxes and bars fixed to corners, never to pixels | `p.words.text(.TopLeft, 3.0, 3.0, 5.0, white, "Coins 2")` |
| `sound.blood`, `tone.blood` | What is heard: once, or for as long as a step says it | `s.play(.Hit, kit.How {})`, `s.hold(.Engine, kit.How { pitch: 1.2 })` |
| `color.blood`, `dice.blood` | Colours, chance with a name | `kit.rgb(0xFFC928)`, `kit.dice(seed, "stones")` |
| `effects.blood` | Sparks, smoke, dust, trails | `p.burst(g.seed, "coin", at, age, kit.Burst {})` |
| `game.blood` | What a game is: the trait `kit.Game` | see below |
| `check.blood` | Stops numbers that are infinite or none at all | nothing to call |

Each file begins with a short example.

## A game
A struct called `Play` that implements `kit.Game`: `about`, `meshes`, `start`, `step`, `draw`, `state`, `numbers`, `auto`. A whole one, with a lift, a turning wheel and a player of its own that wins: [`example/game/game.blood`](example/game/game.blood). `web.blood` beside it holds the exports for the page and the tools ([cli/CONTRACT.md](../cli/CONTRACT.md)); copy it as it is.

- **Move the solids first, then the walker, then the camera.** Keep the order of the list from step to step: the walker remembers by number what it stands on, and goes along with it.
- **`draw` begins with an empty picture every time** and can't change the game.
- **The walker is a ball** of radius 0.4 m that stands on its feet. It goes up and down steps of up to 0.2 m (half its radius) by itself, stands still on slopes of up to 45 degrees, and doesn't feel a ceiling higher than 0.8 m.
- **Nothing is too thin or too fast**: the walker, `kit.slide` and `first_ball` look at the whole way, so they pass through nothing that stands still, and no lift carries anybody through a wall. Only something that moves by itself more than a radius in a step (24 m/s) can jump over a walker that isn't standing on it.
- **The camera needs the solids at once**: `kit.follow(feet, level)`, and `eye.jump_to(feet, level)` after somebody was put elsewhere. So not even the first picture is behind a wall.
- **A number that is infinite or none** (0 / 0) never gets to the graphics card. What had it is left out of the picture, and `orc_problem` says what it was and in which step. A solid or a ray with such a number touches nothing.
- Jump forgiveness: a press counts up to 6 steps after an edge and 7 before landing (`hero.steer.late_steps`, `early_steps`). Letting go early makes a small hop.
- `kit.walls(13.0, 13.0, 2.4, 0.3)` is four walls round a room of that size inside; `kit.room` has the floor too, first in the list.
- **Boxes** up to 3 high are bars and marks and get round ends; dark ones from 5 high are panels, with an edge and depth. Everything else stays as it is.
- **Text has size 4 or more**, 5 for what counts: 4 is 14 pixels in a picture 360 high. Few words, numbers first.
- `haze` is how far one sees, in metres; 0 is for ever.

## Not in it
Things that fall and stack, tilted ground (only balls slope; blocks and cylinders stand upright), gamepad, touch, music.

## Checks
```sh
node tools/test-packages.mjs kit plain # with the pinned compiler
node kit/plain/make-shader.mjs --check
kit/example/build.sh                   # puts the example together as a game's folder and builds it for the browser
node kit/example/play.mjs              # after it: plays it without a screen, and reads every drawing command;
                                       # with --write FILE.play it puts down what its own player pressed
```

## Looks
A game fills `kit.Picture` and never paints. What it gets without asking: sunlight with soft shadows (`packages/sun`), the sky mirrored in what is smooth, light that may be brighter than white with a tone curve that brings it to the screen, glow around whatever is bright, clouds, worn edges on boxes and cylinders, a little unevenness in every plain colour, smooth edges. So leave out painted shadows and stand-in lights, and don't fill large surfaces with full-strength or pure white colours: `0xE9E4D8` looks better than `0xFFFFFF`.

**Models.** Name them in `about`: `kit.about("Moon Race").model("ship.glb").model("ring.glb")`, files below `assets/`, and draw them with `p.add(kit.Thing { shape: .Model(0), at, turn })`. `color` tints a model, `size` stretches it. A file that is missing or broken stops the game with its name.
- Metres, +y up, **front to -z**, the origin where the game puts it: the feet of a figure, the middle of a ship. glTF 2.0 in one `.glb`, triangles with indices and normals.
- One file is one stiff thing. What moves by itself, such as a wheel, is a file of its own with its pivot in the origin.
- Materials with colour, metal, roughness and emission; colours in the corners multiply the material's. Emission 1 in the file is 4 here, so it glows.
- Pictures inside the file, PNG or JPEG: colour, normal, roughness and metal (closed-in places in red), emission. Up to 512, 1024 and 2048 a side are shown on low, medium and high. Closed-in places are read from that same picture, not from one of their own. They are decoded on another thread; until then the material's plain colour stands there.
- Refused with a reason: node matrices, compressed meshes, cameras, lights, every extension but `KHR_materials_specular`. Bones and clips are read and not used.
- **Glass:** a material with `alphaMode` `BLEND`; its alpha says how much it covers, 0.15 for clear glass and 0.6 for dark. One sees what is behind it, and it mirrors the sky, most at a flat angle. One thin layer that looks outwards, roughness near 0.05. `MASK` is painted solid, and only the front of a triangle is drawn, whatever `doubleSided` says.
- As a rule up to 15,000 triangles for the hero, 3,000 for a thing, 500 for what stands there a hundred times, 150,000 in a picture. All copies of one model are one draw for each material with pictures, and one for all the others together.

**Surfaces** of a thing without a file: `rough` (0 a mirror, 1 chalk), `metal`, and `glow` (1 is as bright as white in the sun, from 3 on it spills over). In a model `glow` is for its glowing parts: 0 as made, 1 twice as bright, -1 off. `casts: false` for what throws no shadow, such as a flame.

**What it is made of:** `stuff` on a thing, or `p.of(.Stone)` right after `p.box(..)` and the like: `Stone`, `Brick`, `Tile`, `Wood`, `Metal`, `Rust`, `Sand`, `Earth`, `Grass`, `Snow`, `Cloth`, `Limestone` (pale and even, for paving and columns; also by the name sandstone). Cracks, joints, boards and scratches are worked out in metres; `color` stays the colour. In a model the material's name does it: anything with `stone`, `brick`, `wood`, `rust`, `steel` and so on in it, as long as the material has no pictures. On the low level the finest layers and the relief are left out.

**Water:** `p.sea = .Some(kit.Sea { level: -1.0 })` is a sea up to the horizon, with waves, foam where something stands in it, the sky and the sun on it. `clear` says how far down one sees the ground. It is only a picture: whoever falls in is the game's business.

**Speed:** played in the page, a game begins with a careful picture, and the kit makes it richer while the graphics card has room to spare, and cheaper when pictures come too late (`pace.blood`). It changes only the picture, never the game. Whoever puts `?level=low`, `medium` or `high` into the address gets that and nothing else, and so do the tools.

**Mirrors:** smooth metal and glass mirror the sky with its clouds or nebula and the ground's colour. They don't mirror other things.

**Lamps:** what glows lights what is near it, by itself, so a gate, a flame or a lamp in a model needs nothing more. `p.lamp(at, color, reach, bright)` is for light without a body; reach in metres. The sixteen lights that count most for what the camera sees are used, twelve on the medium level and four on low. They throw no shadow.

**Sparks, smoke, dust, trails:** `p.burst`, `p.stream`, `p.trail`, `p.ring`, `p.motes`, and `p.debris` for thousands of tumbling pieces of one shape, all in `effects.blood`. They are worked out from an age or from `p.time` and a named seed, so there is nothing to keep, and the rules can't depend on them.

**Light and air:** `sun` (where it stands), `sun_color`, `sky` (straight up), `horizon`, `shade` (how much light comes from everywhere: 0.15 in space, 0.45 on a clear day, 0.8 under clouds), `haze`, `clouds`, `exposure`, `bloom`. In space: `stars: 1.0`, `nebula: 0.7` with `nebula_color`, dark `sky` and `horizon`.
