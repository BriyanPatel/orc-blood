// What things are made of, worked out from numbers: stone, brick, wood, worn metal. Nothing is stored and nothing repeats.
// Places are metres from the thing's middle along its own sides, so a pattern moves with the thing. After a change:
// node kit/plain/make-shader.mjs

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

// Thin lines where the noise goes through its middle: cracks, veins, scratches. 1 on the line.
fn line(n: f32, wide: f32) -> f32 { return 1.0 - smoothstep(0.0, wide, abs(n - 0.5)); }

// The numbers are those of `kit.Stuff`.
const STONE = 1u;
const BRICK = 2u;
const TILE = 3u;
const WOOD = 4u;
const METAL = 5u;
const RUST = 6u;
const SAND = 7u;
const EARTH = 8u;
const GRASS = 9u;
const SNOW = 10u;
const CLOTH = 11u;

struct Made {
  // times the thing's own colour, and a colour that covers so much of it (w)
  tint: vec3f,
  over: vec4f,
  // added to the roughness; metal is multiplied
  rough: f32,
  metal: f32,
  // metres that the surface stands out
  high: f32,
  // how closed in
  open: f32,
}

// `side`: its own normal. `long`: which of its own axes the grain of wood runs along. `fine`: 1 near, 0 where a millimetre
// is smaller than a pixel. `many`: 0 on the low level, which leaves out the finest layers.
fn made_of(kind: u32, at: vec3f, side: vec3f, long: vec3f, near: f32, fine: f32, many: bool) -> Made {
  var m = Made(vec3f(1.0), vec4f(0.0), 0.0, 1.0, 0.0, 1.0);
  let big = cloudy(at * 1.7 + 19.0);
  let middle = cloudy(at * 6.3 + 5.0);
  var small = 0.5;
  if (many && near > 0.0) { small = mix(0.5, cloudy(at * 31.0), near); }
  let spots = big * 0.5 + middle * 0.35 + small * 0.15 - 0.5;
  // the two axes that lie in this side
  let a = abs(side);
  let flat_ = select(select(at.xy, at.zy, a.x > a.z), at.xz, a.y > max(a.x, a.z));
  switch kind {
    case STONE: {
      let vein = line(cloudy(at * 2.9 + big * 1.5 + 40.0), 0.045) * smoothstep(0.35, 0.65, middle);
      m.tint = vec3f(1.0 + spots * 0.62) * mix(vec3f(1.0), vec3f(0.96, 0.98, 1.05), big);
      m.tint *= 1.0 - 0.5 * vein;
      m.rough = 0.12 + spots * 0.2;
      m.high = spots * 0.016 + (small - 0.5) * 0.004 - vein * 0.007;
      m.open = 1.0 - 0.45 * vein;
    }
    case BRICK, TILE: {
      let size = select(vec2f(0.5, 0.5), vec2f(0.25, 0.08), kind == BRICK);
      var p = flat_ / size;
      if (kind == BRICK) { p.x += 0.5 * f32(i32(floor(p.y)) & 1); }
      let cell = floor(p);
      let from_edge = (0.5 - abs(fract(p) - 0.5)) * size + (middle - 0.5) * select(0.002, 0.006, kind == BRICK);
      let gap = select(0.005, 0.007, kind == BRICK);
      // the joint blurs as it gets thinner than a pixel
      let solid = mix(0.86, smoothstep(gap * 0.6, gap * 1.6, min(from_edge.x, from_edge.y)), fine);
      let one = chance(vec3i(vec2i(cell), i32(a.y > 0.7) * 7 + 3));
      m.tint = vec3f((0.82 + 0.36 * one) * (1.0 + spots * 0.4)) * mix(vec3f(1.04, 0.98, 0.94), vec3f(0.96, 1.0, 1.05), chance(vec3i(vec2i(cell), 11)));
      m.over = vec4f(vec3f(0.42, 0.39, 0.35) * (0.8 + 0.4 * middle), 1.0 - solid);
      m.rough = select(-0.12, 0.2, kind == BRICK) * solid + 0.3 * (1.0 - solid) + spots * 0.15;
      m.high = solid * 0.007 + (one - 0.5) * 0.002 * solid + spots * 0.004;
      m.open = mix(0.55, 1.0, solid);
    }
    case WOOD: {
      let along = dot(at, long);
      let across = at - long * along;
      // boards 14 cm wide, each from another tree
      let board = floor(dot(across, vec3f(1.0, 0.62, 1.0)) / 0.14);
      let from_edge = abs(fract(dot(across, vec3f(1.0, 0.62, 1.0)) / 0.14) - 0.5);
      let shift = chance(vec3i(i32(board), 5, 9));
      let grown = vec3f(across * 9.0 + shift * 40.0) + long * (along * 0.55 + shift * 9.0);
      let wave = cloudy(grown * 0.6);
      let rings = 0.5 + 0.5 * sin((wave * 5.0 + dot(across, vec3f(1.0)) * 11.0) * 6.28);
      let fibre = mix(0.5, cloudy(across * 130.0 + long * along * 5.0), near);
      let joint = smoothstep(0.5, 0.478, from_edge);
      m.tint = mix(vec3f(0.62, 0.55, 0.5), vec3f(1.14, 1.08, 1.0), rings * 0.6 + fibre * 0.4) * (0.82 + 0.34 * shift) * mix(0.35, 1.0, joint);
      m.rough = 0.05 + (0.5 - rings) * 0.12 + (1.0 - joint) * 0.2;
      m.high = rings * 0.0016 + (fibre - 0.5) * 0.0018 + joint * 0.004;
      m.open = mix(0.5, 1.0, joint);
    }
    case METAL, RUST: {
      // rolled one way, dented a little, scratched
      let brushed = mix(0.5, cloudy(vec3f(at.x * 4.0, at.y * 160.0, at.z * 4.0)), near);
      let scratch = line(cloudy(vec3f(at.x * 7.0 + at.y * 3.0, at.y * 1.3 - at.x * 0.7, at.z * 7.0) + 60.0), 0.012) * step(0.52, middle) * fine;
      m.tint = vec3f(1.0 + spots * 0.24 + scratch * 0.35);
      m.rough = spots * 0.35 + (brushed - 0.5) * 0.12 + scratch * 0.15;
      m.high = (big - 0.5) * 0.006 + (brushed - 0.5) * 0.0004 - scratch * 0.0012;
      if (kind == RUST) {
        let eaten = smoothstep(0.50, 0.62, big * 0.55 + middle * 0.35 + small * 0.10);
        m.over = vec4f(mix(vec3f(0.13, 0.035, 0.012), vec3f(0.42, 0.14, 0.03), small * 0.6 + middle * 0.4), eaten);
        m.metal = 1.0 - eaten;
        m.rough += eaten * 0.55;
        m.high += eaten * (small - 0.3) * 0.004;
      }
    }
    case SAND, SNOW: {
      let ripple = 0.5 + 0.5 * sin((at.x * 0.6 + at.z + cloudy(at * 1.1) * 1.6) * select(34.0, 9.0, kind == SNOW));
      m.tint = vec3f(1.0 + spots * select(0.3, 0.1, kind == SNOW)) * mix(vec3f(1.0), select(vec3f(0.9, 0.86, 0.8), vec3f(0.9, 0.95, 1.05), kind == SNOW), 1.0 - ripple);
      m.rough = select(0.25, 0.1, kind == SNOW) + spots * 0.1;
      m.high = ripple * select(0.004, 0.012, kind == SNOW) * near + spots * 0.03 + (small - 0.5) * 0.002;
    }
    case EARTH, GRASS: {
      let tuft = mix(0.5, cloudy(vec3f(at.x * 38.0, at.y * 8.0, at.z * 38.0)), near);
      let dry = smoothstep(0.45, 0.75, big * 0.6 + middle * 0.4);
      m.tint = vec3f(1.0 + spots * 0.7 + (tuft - 0.5) * 0.5);
      if (kind == GRASS) { m.tint *= mix(vec3f(0.85, 1.0, 0.8), vec3f(1.35, 1.1, 0.75), dry); }
      m.rough = 0.3;
      m.high = tuft * 0.012 + spots * 0.04;
      m.open = 0.72 + 0.28 * tuft;
    }
    case CLOTH: {
      let thread = flat_ * 420.0;
      let weave = mix(0.5, 0.5 + 0.25 * (sin(thread.x) + sin(thread.y)), fine);
      m.tint = vec3f(0.9 + weave * 0.2 + spots * 0.25);
      m.rough = 0.3;
      m.high = weave * 0.0006 + (big - 0.5) * 0.02;
    }
    default: {
      // no paint is quite even
      m.tint = vec3f(1.0 + spots * 0.17);
      m.rough = spots * 0.2;
      m.high = (small - 0.5) * 0.0022 + (middle - 0.5) * 0.002;
    }
  }
  return m;
}

// The normal of a surface that stands out by `high` metres. Only from how it changes from pixel to pixel: one look instead
// of four (after Mikkelsen, Bump Mapping Unparametrized Surfaces on the GPU, 2010).
fn bumped(n: vec3f, across: vec3f, down: vec3f, by_x: f32, by_y: f32) -> vec3f {
  let r1 = cross(down, n);
  let r2 = cross(n, across);
  let area = dot(across, r1);
  let slope = (r1 * by_x + r2 * by_y) * sign(area);
  return normalize(abs(area) * n - slope);
}
