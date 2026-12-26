// The sky of the small picture, with stars. Places are relative to the camera, depth is reversed, light is
// linear until `on_screen`. The part down to the line of === is the same in both files.
// After a change: node kit/plain/make-shader.mjs

struct Frame {
  matrix: mat4x4f,
  // to the picture's right and upper edge and to its middle, one metre ahead
  right: vec4f,
  up: vec4f,
  ahead: vec4f,
  sun: vec4f,
  sun_color: vec4f,
  sky: vec4f,
  horizon: vec4f,
  // stars, thickness of the haze per metre, share of the light from everywhere
  more: vec4f,
}
@group(0) @binding(0) var<uniform> frame: Frame;

fn on_screen(light: vec3f) -> vec4f {
  let c = clamp(light, vec3f(0.0), vec3f(1.0));
  return vec4f(select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c < vec3f(0.0031308)), 1.0);
}

// ===

struct Sky {
  @builtin(position) at: vec4f,
  @location(0) way: vec3f,
}

@vertex fn vs(@builtin(vertex_index) i: u32) -> Sky {
  // one triangle over the whole picture
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var out: Sky;
  out.at = vec4f(p, 0.0, 1.0);
  out.way = frame.ahead.xyz + frame.right.xyz * p.x + frame.up.xyz * p.y;
  return out;
}

fn chance(p: vec3f) -> f32 {
  var q = fract(p * vec3f(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

@fragment fn fs(p: Sky) -> @location(0) vec4f {
  let way = normalize(p.way);
  var light = mix(frame.horizon.rgb, frame.sky.rgb, smoothstep(0.0, 0.6, abs(way.y)));
  let grid = way * 90.0;
  let cell = floor(grid);
  if (chance(cell) < frame.more.x * 0.06) {
    let off = length(grid - cell - 0.5);
    light += vec3f(smoothstep(0.16, 0.0, off) * (0.3 + 0.7 * chance(cell + 7.0)));
  }
  return on_screen(light);
}
