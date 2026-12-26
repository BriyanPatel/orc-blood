// The sky of the small picture, with stars. Places are relative to the camera, depth is reversed, light is
// linear and may be brighter than 1. The part down to the line of === is the same in all files that have it.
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
  // stars, 1.73 / how far one sees, share of the light from everywhere, seconds
  more: vec4f,
  // exposure, how much the glow counts, clouds, nebula
  tone: vec4f,
  nebula: vec4f,
  // width, height, and one divided by each
  size: vec4f,
}
@group(0) @binding(0) var<uniform> frame: Frame;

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

// Chance from whole numbers: multiplied and folded a few times.
fn chance(cell: vec3i, which: u32) -> f32 {
  var h = u32(cell.x) * 0x9582c095u + u32(cell.y) * 0x85fdf8d9u + u32(cell.z) * 0xc6b5f163u + which * 0xdf2d351bu;
  h = (h ^ (h >> 14u)) * 0x8b04fa7fu;
  h = (h ^ (h >> 17u)) * 0xa3c600e7u;
  h ^= h >> 13u;
  return f32(h >> 8u) / 16777216.0;
}

@fragment fn fs(p: Sky) -> @location(0) vec4f {
  let way = normalize(p.way);
  var light = mix(frame.horizon.rgb, frame.sky.rgb, smoothstep(0.0, 0.6, abs(way.y)));
  let grid = way * 90.0;
  let cell = vec3i(floor(grid));
  if (chance(cell, 0u) < frame.more.x * 0.06) {
    let off = length(grid - vec3f(cell) - 0.5);
    light += vec3f(smoothstep(0.16, 0.0, off) * (0.3 + 2.2 * pow(chance(cell, 1u), 6.0)));
  }
  return vec4f(light, 1.0);
}
