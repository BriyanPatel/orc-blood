# First page: what cannot be guessed

Every rule below is something a coding agent cannot safely infer from Blood's syntax or WebGPU defaults. **Nothing here is marked as fact unless checked against code committed to this repository.**

## World, mesh, camera, depth, and light

| Convention | Checked facts (engine packages on `main`) | Still unchecked |
|---|---|---|
| **Up and ahead** | **Right-handed: `+Y` up, `-Z` ahead (north), `+X` right** (`render.Camera`: at `yaw = 0, pitch = 0`, `forward = (0, 0, -1)`, `right = (1, 0, 0)`, `up = right.cross(forward) = (0, 1, 0)`; `basis.WORLD_Y_MIN = -64` m, `WORLD_Y_MAX = 192` m). `Camera.yaw` positive turns **left** (radians); `Camera.pitch` positive tilts **up**; `Camera.fov` is vertical FOV in radians (`packages/render/camera.blood`, `packages/basis/coord.blood`, `starters/space/game/picture.blood`). | `kit/` vector/camera definitions (waiting for `kit/`). |
| **Units (metres)** | **1 world unit = 1 metre** (`basis.CHUNK_SIZE = 32` at 1 m, `basis.Cell` in metres, `render.Camera.at` in metres, `render.NEAR_M = 0.1` m). Fixed-point network/save coordinates use `basis.WorldPos` in **millimetres** (`MM_PER_M = 1000`, `mm_to_m(v) = v.to_f32() / 1000.0`, `packages/basis/coord.blood`). | `kit/` defaults (waiting for `kit/`). |
| **Triangle winding** | **Front faces are counter-clockwise (CCW) by default**: `render.Pipeline` defaults to `cull: 1` (back faces hidden) and `clockwise: false` (CCW for glTF models and general meshes; terrain pipelines set `clockwise: true`; `packages/render/commands.blood`). `model.Mesh.indices` is a CCW triangle list (`packages/model/types.blood`). | `kit/` primitive meshes and `kit/plain` pipeline (waiting for `kit/`). |
| **Camera-relative places** | **Draw in camera-relative metres** (`world_pos - camera.at`): `render.Camera.view_proj()` and `shifted_proj()` are column-major `[f32; 16]` matrices taking camera-relative metres to clip space — they do **not** subtract `Camera.at`. `Camera.sees(lo, hi)` also takes a camera-relative box (`packages/render/camera.blood`). | `kit/plain` shader upload (waiting for `kit/`). |
| **Depth buffer** | **Infinite reverse-Z**: `render.Camera.view_proj()` maps `NEAR_M` (`0.1` m) to depth **`1.0`** and infinity to **`0.0`** (`z_ndc = NEAR_M / distance`, `packages/render/camera.blood`, `packages/render/render_tests.blood`). Use `render.Format.Depth32`, clear depth to `0.0`, and compare with `Compare.Greater` (or `GreaterEqual`). | `kit/plain` depth pass setup (waiting for `kit/`). |
| **Light and colour space** | **Linear light for filtering and vertex colours**: `texture.Use.Color` decodes sRGB bytes via `TO_LINEAR`, averages mips in linear light, re-encodes to sRGB, and emits `RGBA8_SRGB` (`render.Format.Rgba8Srgb`); `Use.Normal` and `Use.Data` stay linear `RGBA8` (`packages/texture/texture.blood`, `packages/texture/srgb.blood`). In `model`, `Mesh.colors` is linear RGBA; base colour and emissive images are sRGB; normal, roughness, metallic, and occlusion images are linear (`packages/model/types.blood`). | Shader lighting math, tone mapping, and swapchain output format (`packages/render` has no shaders; waiting for `kit/` and `packages/view`). |

## Game contract and UI (checked against `cli/CONTRACT.md`)

Checked against `cli/CONTRACT.md` (contract version 1):

- **Fixed step, no clock:** `orc_step` advances exactly `1/60` second per call. Drawing (`orc_draw`) must not mutate game state. Same seed + same inputs must produce the same numbers and the same picture.
- **Input signs (watch yaw!):** `look_x` / `look_y` (radians per step) and `point_x` / `point_y` (`-1` to `1`) are positive **right** and **up** — subtract `look_x` when updating `render.Camera.yaw` (where positive turns left). `wheel` is in notches, positive **up**. Up to 24 held actions as bits in `held: u32`; detect newly pressed actions against the previous step.
- **Camera readout (`orc_camera` and `orc_free_camera`):** `orc_camera` returns 11 `f32` values — `eye` (`x y z`), unit `ahead` (`x y z`), `up` (`x y z`), vertical FOV in **radians**, and `near` distance. `orc_free_camera` also takes vertical FOV in radians (`0` restores the game's camera).
- **Shaders:** WGSL with entry points `vs` and `fs`.
- **Numbers (`orc_numbers`):** one `name value` pair per line in fixed order; first line is `state` (`playing`, `won`, `lost`, or `menu`). No exponents, at most 4 decimals; `NaN` or infinity goes to `orc_problem`.
- **On-screen text and boxes (`orc_words`):** anchored to corners/edges (`tl t tr l c r bl b br`), sized in hundredths of `min(width, height)` (never pixels). `X` and `Y` move inward from edges, or right/down from a middle. Colours are sRGB `RRGGBBAA`. Plain text only, never HTML.

## Next to read

- Language traps (verified against Blood 0.0.23): [blood.md](blood.md)
- Export contract between games and `orc`: `cli/CONTRACT.md` (in the engine repo)
