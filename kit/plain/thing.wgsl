// The things of the small picture, in one light. Places are relative to the camera, depth is reversed, light is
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

// A file says at most 1 for a light; this is what it means.
const MADE_TO_SHINE = 4.0;

struct Point {
  @builtin(position) at: vec4f,
  @location(0) place: vec3f,
  @location(1) normal: vec3f,
  @location(2) color: vec3f,
  @location(3) glow: vec3f,
}

@vertex fn vs(
  // a corner: place, normal, place in its pictures; its own colour and roughness; its own light and metal. A roughness
  // below 0 says that the shape has no surface of its own and takes the thing's.
  @location(0) corner: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f, @location(3) paint: vec4f, @location(4) shine: vec4f,
  // the thing: three rows that place it, its colour and glow, its roughness and metal
  @location(5) x: vec4f, @location(6) y: vec4f, @location(7) z: vec4f, @location(8) color: vec4f, @location(9) surface: vec4f,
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
  out.color = paint.rgb * color.rgb;
  // a shape shines in its colour, a model where it was made to
  out.glow = select(shine.rgb * color.rgb * MADE_TO_SHINE * max(1.0 + color.a, 0.0), out.color * color.a, paint.a < 0.0);
  return out;
}

@fragment fn fs(p: Point) -> @location(0) vec4f {
  let n = normalize(p.normal);
  let shade = frame.more.z;
  let all_round = mix(frame.horizon.rgb * 0.55, mix(frame.sky.rgb, vec3f(1.0), 0.6), n.y * 0.5 + 0.5);
  let light = frame.sun_color.rgb * max(dot(n, frame.sun.xyz), 0.0) * (1.0 - shade) * 1.25 + all_round * shade;
  let color = p.color * light + p.glow;
  // squared, so that near things keep their colours
  let far = length(p.place) * frame.more.y;
  let clear = exp(-far * far);
  return vec4f(mix(frame.horizon.rgb, color, clear), 1.0);
}
