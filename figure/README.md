# figure

Figures with a skeleton, out of any `.glb`. This package poses them; drawing comes with the next one.

```blood
let fox = figure.load(bytes) catch { t => { say("${t.what} ${t.fix}") ; return } }
fox.once(["jump", "wave"])                                // these play one time; all others repeat

let f = figure.Figure.new(fox)
let (neck, hand) = (fox.joint("neck") ?? 0, fox.joint("hand.R") ?? 0)

// every step
f.at = place
f.turn = figure.facing(way)
let _ = f.play(fox, if fast { "run" } else { "walk" }, 0.2)   // the same clip again goes on, so call it always
if waves { let _ = f.play_over(fox, "wave", "shoulder.R", 0.15) }
if near { f.look(neck, ball, 1.2) } else { f.look_away(neck) }
f.step(fox, dt)
let lantern = f.holds(fox, hand)                           // where a thing in its hand is
```

| You want | Use |
|---|---|
| Another clip, faded | `play`, `play_again` from its beginning |
| Only the arm, or the upper body | `play_over(body, clip, joint, fade)`: that joint and all that hangs on it |
| A head that follows somebody | `look(joint, place, most)`: the figure's front goes there, at most so many radians |
| An arm that points | `point(body, joint, next, place, most)`: the next joint comes to lie that way |
| A joint turned by hand | `bend(joint, turn)`, in the figure's axes: x its left, y up, z ahead |
| A thing in a hand | `holds(body, joint)`: put it there as it would be at rest, upright and facing +z |
| Steps that keep up with the ground | `set_speed(speed / the clip's own)` |

- **Every rig works.** The joints' own axes, which each program lays differently, never matter: all is measured against the resting model, whose front is +z, as glTF asks.
- **Names that aren't there** give `false` or none, never a crash. `body.clips()` and `body.joints()` list what there is.
- **The same on every computer:** the same steps give the same bits on Apple's chips, x86-64 and in WebAssembly. A test holds that.
- **What it can't take, it says,** with what to do about it: no skeleton, a mesh that isn't bound to it, more than 256 joints, a damaged file. So far it also refuses some ordinary things, such as cameras in the file and a few extensions; that comes next.
