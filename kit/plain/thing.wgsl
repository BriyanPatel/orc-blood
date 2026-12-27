// The things. Behind frame.wgsl and the sun's functions (packages/sun). After a change: node kit/plain/make-shader.mjs

@group(2) @binding(0) var color_picture: texture_2d<f32>;
@group(2) @binding(1) var normal_picture: texture_2d<f32>;
// how closed in (red), how rough (green), how much metal (blue)
@group(2) @binding(2) var surface_picture: texture_2d<f32>;
@group(2) @binding(3) var glow_picture: texture_2d<f32>;
@group(2) @binding(4) var pictures: sampler;
// how much of the sky each point sees (package lens)
@group(3) @binding(0) var sky_seen: texture_2d<f32>;
@group(3) @binding(1) var soft_: sampler;
// what a mirror sees, blurred more in each smaller size (around.wgsl)
@group(3) @binding(2) var around: texture_2d<f32>;

// A file says at most 1 for a light; this is what it means.
const MADE_TO_SHINE = 4.0;
// Kinds of thing: a model or an own shape, a box, a cylinder.
const BOX = 1u;
const CYLINDER = 2u;

struct Point {
  // the same to the bit as in form.wgsl
  @invariant @builtin(position) at: vec4f,
  @location(0) place: vec3f,
  @location(1) normal: vec3f,
  @location(2) color: vec3f,
  @location(3) glow: vec3f,
  @location(4) uv: vec2f,
  // how rough, how much metal
  @location(5) surface: vec2f,
  // metres from its middle, along its own sides; half its size, and which kind it is
  @location(6) within: vec3f,
  @location(7) @interpolate(flat) half_size: vec3f,
  @location(8) @interpolate(flat) kind: vec2u,
  // its own sides, one metre long
  @location(9) @interpolate(flat) side_x: vec3f,
  @location(10) @interpolate(flat) side_y: vec3f,
  @location(11) @interpolate(flat) side_z: vec3f,
}

@vertex fn vs(
  // a corner: place, normal, place in its pictures; its own colour and roughness; its own light and metal. A roughness
  // below 0 says that the shape has no surface of its own and takes the thing's.
  @location(0) corner: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f, @location(3) paint: vec4f, @location(4) shine: vec4f,
  // the thing: three rows that place it, its colour and glow, its roughness, metal and kind
  @location(5) x: vec4f, @location(6) y: vec4f, @location(7) z: vec4f, @location(8) color: vec4f, @location(9) surface: vec4f,
) -> Point {
  let c = vec4f(corner, 1.0);
  let place = vec3f(dot(x, c), dot(y, c), dot(z, c));
  // the thing's own sides; a normal is stretched the other way round than a place
  let a = vec3f(x.x, y.x, z.x);
  let b = vec3f(x.y, y.y, z.y);
  let d = vec3f(x.z, y.z, z.z);
  let long = vec3f(length(a), length(b), length(d));
  let plain = paint.a < 0.0;
  var out: Point;
  out.at = frame.matrix * vec4f(place, 1.0);
  out.place = place;
  out.normal = a * (normal.x / dot(a, a)) + b * (normal.y / dot(b, b)) + d * (normal.z / dot(d, d));
  out.color = paint.rgb * color.rgb;
  // a shape shines in its colour, a model where it was made to
  out.glow = select(shine.rgb * color.rgb * MADE_TO_SHINE * max(1.0 + color.a, 0.0), out.color * max(color.a, 0.0), plain);
  out.uv = uv;
  out.surface = select(vec2f(paint.a, shine.a), surface.xy, plain);
  out.within = corner * long;
  out.half_size = long * 0.5;
  out.kind = vec2u(u32(surface.z), u32(plain));
  out.side_x = a / long.x;
  out.side_y = b / long.y;
  out.side_z = d / long.z;
  return out;
}

// Nothing real has an edge like a knife. Near the edges of a box and of a cylinder's lids the normal turns towards the
// next side, so that the edge catches the light. It costs no triangles.
fn worn(p: Point, n: vec3f) -> vec3f {
  let h = p.half_size;
  var own: vec3f;
  if (p.kind.x == BOX) {
    let r = min(0.035, 0.25 * min(h.x, min(h.y, h.z)));
    own = sign(p.within) * clamp((abs(p.within) - h + r) / r, vec3f(0.0), vec3f(1.0));
  } else {
    let r = min(0.03, 0.25 * min(h.x, h.y));
    let out = length(p.within.xz);
    let round = p.within.xz / max(out, 0.0001) * clamp((out - h.x + r) / r, 0.0, 1.0);
    own = vec3f(round.x, sign(p.within.y) * clamp((abs(p.within.y) - h.y + r) / r, 0.0, 1.0), round.y);
  }
  let turned = p.side_x * own.x + p.side_y * own.y + p.side_z * own.z;
  let size = length(turned);
  if (size < 0.5) { return n; }
  // from far away an edge is thinner than a pixel and would only flicker
  return normalize(mix(n, turned / size, clamp(1.6 - length(p.place) * 0.02, 0.0, 1.0)));
}

fn chance(cell: vec3i) -> f32 {
  var h = u32(cell.x) * 0xa1c3f8e5u + u32(cell.y) * 0x9b52d74fu + u32(cell.z) * 0xe60d3b29u;
  h = (h ^ (h >> 13u)) * 0xb3f6a94du;
  h ^= h >> 16u;
  return f32(h >> 8u) / 16777216.0;
}
// Soft chance between whole numbers, 0 to 1.
fn cloudy(p: vec3f) -> f32 {
  let c = vec3i(floor(p));
  let f = fract(p);
  let k = f * f * (3.0 - 2.0 * f);
  var sum = 0.0;
  for (var i = 0; i < 8; i++) {
    let o = vec3i(i & 1, (i >> 1) & 1, i >> 2);
    let w = mix(1.0 - k, k, vec3f(o));
    sum += chance(c + o) * w.x * w.y * w.z;
  }
  return sum;
}

// Package sun mirrors only the plain sky. This is what is there besides: nebula, clouds, the sun's glow.
fn mirrored(s: Surface, view: vec3f) -> vec3f {
  let r = reflect(-view, s.normal);
  var q = r.xz / (abs(r.x) + abs(r.y) + abs(r.z));
  if (r.y < 0.0) { q = (1.0 - abs(q.yx)) * select(vec2f(-1.0), vec2f(1.0), q >= vec2f(0.0)); }
  let there = textureSampleLevel(around, soft_, q * 0.5 + 0.5, s.roughness * 4.5).rgb;
  let known = select(sun.ambient_down.rgb, sky_color(r), r.y > 0.0);
  let f0 = mix(vec3f(0.04), s.albedo, s.metallic);
  let f = f0 + (max(vec3f(1.0 - s.roughness), f0) - f0) * pow(1.0 - saturate(dot(s.normal, view)), 5.0);
  return (there - known) * f * (1.0 - s.roughness) * (1.0 - 0.5 * s.roughness) * s.occlusion;
}

// Everything that throws light on it: the sun, the sky and what is in it, the lamps.
fn lit(s: Surface, view: vec3f, place: vec3f, shade: f32) -> vec3f {
  var c = max(direct_light(s, view, sun.to_sun.xyz, sun.sun_light.rgb * shade) + ambient_light(s, view) + mirrored(s, view), vec3f(0.0));
  for (var i = 0u; i < u32(frame.nebula.w); i++) {
    let lamp = frame.lamps[i * 2u];
    let way = lamp.xyz - place;
    let far = length(way);
    // it ends softly at its reach
    let left = clamp(1.0 - pow(far / lamp.w, 4.0), 0.0, 1.0);
    let light = frame.lamps[i * 2u + 1u];
    // a big one is never nearer than its own size
    if (left > 0.0) { c += direct_light(s, view, way / max(far, 0.001), light.rgb * left * left / (far * far + light.w * light.w + 0.15)); }
  }
  return c;
}

@fragment fn fs(p: Point) -> @location(0) vec4f {
  let across = dpdx(p.place); let down = dpdy(p.place);
  // what is finer than a pixel would only flicker
  let size_of_pixel = fwidth(p.within);
  let fine = 1.0 - clamp(length(size_of_pixel) * 14.0, 0.0, 1.0);
  let uv_across = dpdx(p.uv); let uv_down = dpdy(p.uv);
  let paint = textureSample(color_picture, pictures, p.uv);
  let bump = textureSample(normal_picture, pictures, p.uv).xyz * 2.0 - 1.0;
  let more = textureSample(surface_picture, pictures, p.uv);
  let shine = textureSample(glow_picture, pictures, p.uv);

  var n = normalize(p.normal);
  // where the picture's right and its top point to, in the world
  let area = uv_across.x * uv_down.y - uv_down.x * uv_across.y;
  let right = (across * uv_down.y - down * uv_across.y) * sign(area);
  let flat_right = right - n * dot(n, right);
  if (dot(flat_right, flat_right) > 1e-14 && abs(area) > 1e-14) {
    let t = normalize(flat_right);
    let top = -(down * uv_across.x - across * uv_down.x) * sign(area);
    let b = cross(n, t);
    n = normalize(t * bump.x + b * select(-1.0, 1.0, dot(b, top) > 0.0) * bump.y + n * max(bump.z, 0.05));
  }
  if (p.kind.x != 0u) { n = worn(p, n); }
  // no real surface is as even as a triangle. What brings no normals of its own gets a fine grain, the rougher the more
  let own_grain = textureDimensions(normal_picture).x > 1u;
  let rough = p.surface.x * more.g;
  let near = 1.0 - clamp(length(size_of_pixel) * 30.0, 0.0, 1.0);
  if (!own_grain && frame.right.w > 0.0 && near > 0.0 && rough > 0.15) {
    let q = p.within * 21.0;
    let here = cloudy(q) + 0.5 * cloudy(q * 2.7 + 9.0);
    let slope = vec3f(
      cloudy(q + vec3f(0.3, 0.0, 0.0)) + 0.5 * cloudy((q + vec3f(0.3, 0.0, 0.0)) * 2.7 + 9.0),
      cloudy(q + vec3f(0.0, 0.3, 0.0)) + 0.5 * cloudy((q + vec3f(0.0, 0.3, 0.0)) * 2.7 + 9.0),
      cloudy(q + vec3f(0.0, 0.0, 0.3)) + 0.5 * cloudy((q + vec3f(0.0, 0.0, 0.3)) * 2.7 + 9.0)) - here;
    let way = p.side_x * slope.x + p.side_y * slope.y + p.side_z * slope.z;
    n = normalize(n - (way - n * dot(way, n)) * (0.5 * rough * near));
  }

  var s: Surface;
  s.albedo = p.color * paint.rgb;
  s.roughness = clamp(p.surface.x * more.g, 0.045, 1.0);
  s.metallic = p.surface.y * more.b;
  s.normal = n;
  let seen = textureSampleLevel(sky_seen, soft_, p.at.xy * frame.size.zw, 0.0).r;
  s.occlusion = more.r * seen;
  if (!own_grain) {
    // and no paint is quite even
    let spots = cloudy(p.within * 2.3 + 19.0) * 0.6 + cloudy(p.within * 9.0) * 0.4 * fine + 0.2 * (1.0 - fine) - 0.5;
    s.albedo *= 1.0 + spots * 0.16 * smoothstep(0.1, 0.5, rough);
    s.roughness = clamp(s.roughness + spots * 0.3 * rough, 0.045, 1.0);
  }

  let view = normalize(-p.place);
  let shine_of_its_own = p.glow * shine.rgb;
  // the way out of the triangle itself, or the bent edges would shade themselves
  let shade = sun_shadow(p.place, normalize(p.normal), p.at.xy);
  if (p.surface.y < 0.0) {
    // glass: its colour covers a part of what is behind it, and what it mirrors lies on top, most at a flat angle
    let tint = clamp(-p.surface.y * paint.a, 0.0, 1.0);
    s.metallic = 0.0;
    s.occlusion = 1.0;
    let painted = lit(s, view, p.place, shade);
    s.albedo = vec3f(0.0);
    let bare = lit(s, view, p.place, shade);
    let flat_on = 0.04 + 0.96 * pow(1.0 - saturate(dot(s.normal, view)), 5.0);
    let cover = tint + (1.0 - tint) * flat_on;
    return vec4f(add_fog((painted * tint + bare * (1.0 - tint)) / cover + shine_of_its_own, p.place), cover);
  }
  // in a narrow corner a little of the sun is lost too, finer than a shadow map can tell
  let c = lit(s, view, p.place, shade * mix(1.0, s.occlusion, 0.35));
  return vec4f(add_fog(c + shine_of_its_own, p.place), 1.0);
}
