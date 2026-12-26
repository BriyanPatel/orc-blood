// The things of the small picture, in one light. Places are relative to the camera, depth is reversed, light is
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

struct Point {
  @builtin(position) at: vec4f,
  @location(0) place: vec3f,
  @location(1) normal: vec3f,
  @location(2) color: vec4f,
}

@vertex fn vs(
  @location(0) corner: vec3f, @location(1) normal: vec3f,
  @location(2) x: vec4f, @location(3) y: vec4f, @location(4) z: vec4f, @location(5) color: vec4f,
) -> Point {
  let c = vec4f(corner, 1.0);
  let place = vec3f(dot(x, c), dot(y, c), dot(z, c));
  // the thing's own sides; a normal is stretched the other way round than a place
  let a = vec3f(x.x, y.x, z.x);
  let b = vec3f(x.y, y.y, z.y);
  let d = vec3f(x.z, y.z, z.z);
  var out: Point;
  out.at = frame.matrix * vec4f(place, 1.0);
  out.place = place;
  out.normal = a * (normal.x / dot(a, a)) + b * (normal.y / dot(b, b)) + d * (normal.z / dot(d, d));
  out.color = color;
  return out;
}

@fragment fn fs(p: Point) -> @location(0) vec4f {
  let n = normalize(p.normal);
  let shade = frame.more.z;
  let all_round = mix(frame.horizon.rgb * 0.55, mix(frame.sky.rgb, vec3f(1.0), 0.6), n.y * 0.5 + 0.5);
  let light = frame.sun_color.rgb * max(dot(n, frame.sun.xyz), 0.0) * (1.0 - shade) * 1.25 + all_round * shade;
  let color = p.color.rgb * mix(light, vec3f(1.0), p.color.a);
  let clear = exp(-length(p.place) * frame.more.y);
  return on_screen(mix(frame.horizon.rgb, color, clear));
}
