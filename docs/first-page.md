# First page: what cannot be guessed

Every rule below is something a coding agent cannot safely infer from Blood's syntax or WebGPU defaults. **Nothing here is marked as fact unless checked against code committed to this repository.** Unchecked parts stay explicitly marked until `kit/` and the remaining engine packages (`render`, `view`) land on `main`.

## World, mesh, camera, depth, and light

| Convention | Checked facts | Still unchecked |
|---|---|---|
| **Up and ahead** | **`+Y` is vertical up** in `basis` (`WORLD_Y_MIN = -64` m, `WORLD_Y_MAX = 192` m; `ChunkCoord.in_world` checks `c.y` in `packages/basis/coord.blood`). The space starter assumes **`+Y` up and `-Z` ahead** (`starters/space/game/picture.blood`). | `kit.UP`, `kit.AHEAD`, `kit.RIGHT` definitions, handedness, and yaw/pitch signs (waiting for `kit/` and `packages/render`). |
| **Units (metres)** | **1 cell = 1 metre** (`CHUNK_SIZE = 32` at 1 m, `Cell` in metres). Deterministic network/save positions use `WorldPos` in fixed-point **millimetres** (`MM_PER_M = 1000`, `mm_to_m(v) = v.to_f32() / 1000.0`, `packages/basis/coord.blood`). | `kit/` mesh and camera defaults (waiting for `kit/`). |
| **Triangle winding** | **Counter-clockwise (CCW) front faces** for loaded models (`Mesh.indices`: "triangle list, counter-clockwise from the front" in `packages/model/types.blood`). | `kit/` primitive meshes and GPU pipeline front-face/culling state (waiting for `kit/` and `packages/render`). |
| **Camera-relative places** | — | Whether world positions are shifted relative to the camera before `f32` GPU upload (waiting for `kit/` and `packages/render`). |
| **Depth buffer** | — | Whether depth is reversed (near `1.0`, far `0.0`, clear `0.0`, compare `Greater`) (waiting for `kit/` and `packages/render`). |
| **Light and colour space** | **Linear light for colour filtering and vertex colours**: `texture.Use.Color` converts sRGB bytes via `TO_LINEAR`, averages in linear light, re-encodes to sRGB, and emits `RGBA8_SRGB`; `Use.Normal` and `Use.Data` stay linear `RGBA8` (`packages/texture/texture.blood`, `packages/texture/srgb.blood`). In `model`, `Mesh.colors` is linear RGBA, while base colour and emissive images are sRGB and normal/roughness images are linear (`packages/model/types.blood`). | Shader lighting math, tone mapping, and swapchain output format (waiting for `kit/` and `packages/render`). |

## Game contract and UI (checked against `cli/CONTRACT.md`)

Checked against `cli/CONTRACT.md` (contract version 1):

- **Fixed step, no clock:** `orc_step` advances exactly `1/60` second per call. Drawing (`orc_draw`) must not mutate game state. Same seed + same inputs must produce the same numbers and the same picture.
- **Input signs:** `look_x` / `look_y` (radians per step) and `point_x` / `point_y` (`-1` to `1`) are positive **right** and **up**. `wheel` is in notches, positive **up**. Up to 24 held actions as bits in `held: u32`; detect newly pressed actions against the previous step.
- **Camera readout (`orc_camera`):** 11 `f32` values — `eye` (`x y z`), unit `ahead` (`x y z`), `up` (`x y z`), vertical FOV in **radians**, and `near` distance.
- **Numbers (`orc_numbers`):** one `name value` pair per line in fixed order; first line is `state` (`playing`, `won`, `lost`, or `menu`). No exponents, at most 4 decimals; `NaN` or infinity goes to `orc_problem`.
- **On-screen text and boxes (`orc_words`):** anchored to corners/edges (`tl t tr l c r bl b br`), sized in hundredths of `min(width, height)` (never pixels). `X` and `Y` move inward from edges, or right/down from a middle. Colours are sRGB `RRGGBBAA`. Plain text only, never HTML.

## Next to read

- Language traps (verified against Blood 0.0.23): [blood.md](blood.md)
- Export contract between games and `orc`: `cli/CONTRACT.md` (in the engine repo)
