// All that can be in the sky. Behind frame.wgsl and the sun's functions. After a change: node kit/plain/make-shader.mjs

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

// Thin bright threads where two billows meet, 0 to 1.
fn threads(at: vec3f, layers: i32) -> f32 {
  var p = at;
  var sum = 0.0;
  var size = 0.5;
  var before = 1.0;
  for (var i = 0; i < layers; i++) {
    let ridge = 1.0 - abs(cloudy(p) * 2.0 - 1.0);
    // small threads only on the big ones
    let here = ridge * ridge * before;
    sum += here * size;
    before = clamp(here * 1.6, 0.0, 1.0);
    size *= 0.55;
    p = vec3f(p.x * 1.6 + p.z * 1.2, p.y * 2.03, p.z * 1.6 - p.x * 1.2) + 7.1;
  }
  return sum;
}

fn with_nebula(sky: vec3f, way: vec3f, much: f32) -> vec3f {
  // bent only a little: more of it smears everything into streaks
  let bend = vec3f(billows(way * 1.9 + 3.0, 3), billows(way * 1.9 + 11.0, 3), billows(way * 1.9 + 23.0, 3)) - 0.5;
  let at = way * 2.1 + bend * 0.9;
  let gas = billows(at, 7);
  let veil = billows(way * 3.1 - bend * 0.8 + 31.0, 6);
  let cloud = pow(smoothstep(0.42, 0.80, gas), 1.5);
  let thread = threads(at * 1.5 + 13.0, 6) * smoothstep(0.36, 0.66, gas);
  // a second colour next to the first, and dust before both
  let other = frame.nebula.bgr * vec3f(0.55, 0.8, 1.25);
  let tint = mix(frame.nebula.rgb, other, smoothstep(0.38, 0.64, veil));
  let dust = 1.0 - 0.85 * smoothstep(0.50, 0.68, veil);
  let hot = mix(tint, vec3f(1.0, 0.9, 0.82), 0.55);
  return sky * (1.0 - 0.4 * much * smoothstep(0.52, 0.7, veil))
    + (tint * cloud * 1.15 + hot * thread * thread * 1.5 + hot * pow(cloud, 5.0) * 0.8) * dust * much;
}

// What one sees that way when nothing is before it. Stars are finer than a mirror shows.
fn heavens(way: vec3f, with_stars: bool) -> vec3f {
  var light = sky_light(way);
  if (frame.tone.w > 0.0) { light = with_nebula(light, way, frame.tone.w); }
  if (frame.more.x > 0.0 && with_stars) {
    // two sizes: many small ones, and a few that shine
    for (var k = 0; k < 2; k++) {
      let grid = way * select(150.0, 62.0, k == 1);
      let cell = vec3i(floor(grid)) + k * 1000;
      if (chance(cell, 0u) < frame.more.x * select(0.045, 0.012, k == 1)) {
        let off = length(fract(grid) - 0.5 - (vec3f(chance(cell, 3u), chance(cell, 4u), chance(cell, 5u)) - 0.5) * 0.5);
        let warm = chance(cell, 6u);
        let tint = mix(vec3f(0.75, 0.85, 1.3), vec3f(1.3, 1.0, 0.7), warm * warm);
        light += tint * smoothstep(select(0.11, 0.065, k == 1), 0.0, off) * (0.5 + select(2.5, 22.0, k == 1) * pow(chance(cell, 1u), 4.0));
      }
    }
  }
  if (frame.tone.z > 0.0) { light = with_clouds(light, way, frame.tone.z); }
  return light;
}
