// Light becomes colours of the screen: glow, exposure, tone curve. How bright a pixel looks goes into alpha, for
// edges.wgsl. The part down to the line of === is the same in all files that have it.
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

@group(1) @binding(0) var light: texture_2d<f32>;
@group(1) @binding(1) var glow: texture_2d<f32>;
@group(1) @binding(2) var smooth_: sampler;

struct Spot {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}

@vertex fn vs(@builtin(vertex_index) i: u32) -> Spot {
  // one triangle over the whole picture; uv from the top left
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Spot(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

// Up to a soft knee colours stay as they are. Above it the strongest part bends towards 1 and the others go with it, so
// that nothing changes its hue; what is far brighter than white turns white itself, as in a photograph.
fn tone(c: vec3f) -> vec3f {
  let knee = 0.76;
  let top = max(c.r, max(c.g, c.b));
  if (top <= knee) { return c; }
  let bent = 1.0 - (1.0 - knee) * exp((knee - top) / (1.0 - knee));
  return mix(c * (bent / top), vec3f(bent), 1.0 - exp((bent - top) * 0.16));
}
fn on_screen(c: vec3f) -> vec3f { return select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c < vec3f(0.0031308)); }

@fragment fn fs(p: Spot) -> @location(0) vec4f {
  var c = textureSampleLevel(light, smooth_, p.uv, 0.0).rgb + textureSampleLevel(glow, smooth_, p.uv, 0.0).rgb * frame.tone.y;
  // a little darker towards the corners, so that the eye stays in the middle
  let off = p.uv - 0.5;
  c *= frame.tone.x * (1.0 - 0.45 * dot(off, off));
  let s = on_screen(clamp(tone(max(c, vec3f(0.0))), vec3f(0.0), vec3f(1.0)));
  // half a step of the screen's 256, in a fixed pattern, or wide skies show bands
  let at = vec2u(p.at.xy);
  let grain = f32(((at.x * 7u + at.y * 11u + (at.x ^ at.y) * 5u) & 15u)) / 16.0 - 0.47;
  return vec4f(s + grain / 255.0, dot(s, vec3f(0.299, 0.587, 0.114)));
}
