// What a mirror sees: the whole sky and the ground in one small square, its middle straight up, its corners straight down.
// Behind frame.wgsl, the sun's functions and heavens.wgsl. After a change: node kit/plain/make-shader.mjs

struct Spot {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}

@vertex fn vs(@builtin(vertex_index) i: u32) -> Spot {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Spot(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

@fragment fn fs(s: Spot) -> @location(0) vec4f {
  let p = s.uv * 2.0 - 1.0;
  var way = vec3f(p.x, 1.0 - abs(p.x) - abs(p.y), p.y);
  if (way.y < 0.0) { way = vec3f((1.0 - abs(p.y)) * select(-1.0, 1.0, p.x >= 0.0), way.y, (1.0 - abs(p.x)) * select(-1.0, 1.0, p.y >= 0.0)); }
  way = normalize(way);
  var light = min(heavens(way, false), vec3f(24.0));
  // on the ground there is ground below; among the stars there is sky all round
  if (frame.more.x <= 0.0) { light = mix(light, sun.ambient_down.rgb, smoothstep(0.02, -0.12, way.y)); }
  return vec4f(light, 1.0);
}
