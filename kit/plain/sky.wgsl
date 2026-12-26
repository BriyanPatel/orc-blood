// The sky behind everything: the sun's own, with clouds or with stars and nebula. Behind frame.wgsl and the sun's functions. After a change: node kit/plain/make-shader.mjs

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

fn cloudy(p: vec3f) -> f32 {
  let c = vec3i(floor(p));
  let f = fract(p);
  let k = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var sum = 0.0;
  for (var i = 0; i < 8; i++) {
    let o = vec3i(i & 1, (i >> 1) & 1, i >> 2);
    let w = mix(1.0 - k, k, vec3f(o));
    sum += chance(c + o, 2u) * w.x * w.y * w.z;
  }
  return sum;
}
// Big shapes with smaller ones on them, 0 to 1.
fn billows(at: vec3f, layers: i32) -> f32 {
  var p = at;
  var sum = 0.0;
  var size = 0.5;
  for (var i = 0; i < layers; i++) {
    sum += cloudy(p) * size;
    size *= 0.5;
    // turned a little each time, or the grid would show
    p = vec3f(p.x * 1.6 + p.z * 1.2, p.y * 2.03, p.z * 1.6 - p.x * 1.2) + 5.3;
  }
  return sum / (1.0 - size * 2.0);
}

fn with_clouds(sky: vec3f, way: vec3f, much: f32) -> vec3f {
  if (way.y < 0.015) { return sky; }
  // a flat layer high above
  let p = vec3f(way.x, 0.0, way.z) / (way.y + 0.08) * 0.9 + vec3f(frame.more.w * 0.008, frame.more.w * 0.003, 0.0);
  let shape = billows(p, 5);
  let edge = 0.78 - much * 0.52;
  let thick = smoothstep(edge, edge + 0.22, shape);
  if (thick <= 0.0) { return sky; }
  // what lies between here and the sun keeps the light away
  let to_sun = normalize(sun.to_sun.xz + vec2f(0.0001, 0.0)) * 0.22;
  let before = smoothstep(edge - 0.05, edge + 0.4, billows(p + vec3f(to_sun.x, 0.0, to_sun.y), 3));
  let shine = pow(max(dot(way, sun.to_sun.xyz), 0.0), 12.0);
  let light = sun.sun_light.rgb / PI * (0.85 - 0.6 * before + shine * (1.0 - thick) * 1.2) + sun.ambient_down.rgb * 0.7 + sky * 0.12;
  return mix(sky, light, thick * 0.92 * smoothstep(0.015, 0.22, way.y));
}

fn with_nebula(sky: vec3f, way: vec3f, much: f32) -> vec3f {
  let bend = vec3f(billows(way * 1.7 + 3.0, 3), billows(way * 1.7 + 11.0, 3), billows(way * 1.7 + 23.0, 3)) - 0.5;
  let gas = billows(way * 2.2 + bend * 2.6, 6);
  let veil = billows(way * 3.4 - bend * 3.0 + 31.0, 5);
  let bright = pow(smoothstep(0.40, 0.86, gas), 1.6);
  // a second colour next to the first, and dust before both
  let near_by = mix(frame.nebula.rgb, frame.nebula.bgr * vec3f(0.55, 0.8, 1.25), smoothstep(0.35, 0.7, veil));
  let dust = 1.0 - 0.75 * smoothstep(0.5, 0.72, veil);
  return sky * (1.0 - 0.3 * much * smoothstep(0.55, 0.75, veil)) + near_by * bright * dust * much * 1.7 + vec3f(1.0, 0.9, 0.8) * pow(bright, 5.0) * much * 0.5;
}

@fragment fn fs(p: Sky) -> @location(0) vec4f {
  let way = normalize(p.way);
  var light = sky_light(way);
  if (frame.tone.w > 0.0) { light = with_nebula(light, way, frame.tone.w); }
  if (frame.more.x > 0.0) {
    // two sizes: many small ones, and a few that shine
    for (var k = 0; k < 2; k++) {
      let grid = way * select(150.0, 62.0, k == 1);
      let cell = vec3i(floor(grid)) + k * 1000;
      if (chance(cell, 0u) < frame.more.x * select(0.045, 0.012, k == 1)) {
        let off = length(fract(grid) - 0.5 - (vec3f(chance(cell, 3u), chance(cell, 4u), chance(cell, 5u)) - 0.5) * 0.5);
        let warm = chance(cell, 6u);
        let tint = mix(vec3f(0.75, 0.85, 1.3), vec3f(1.3, 1.0, 0.7), warm * warm);
        light += tint * smoothstep(select(0.17, 0.10, k == 1), 0.0, off) * (0.25 + select(1.0, 9.0, k == 1) * pow(chance(cell, 1u), 4.0));
      }
    }
  }
  if (frame.tone.z > 0.0) { light = with_clouds(light, way, frame.tone.z); }
  return vec4f(light, 1.0);
}
