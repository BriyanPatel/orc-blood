// Averages the occlusion's 4 by 4 pattern without crossing edges.
@group(1) @binding(0) var depth: texture_depth_2d;
@group(1) @binding(1) var occlusion: texture_2d<f32>;
@fragment fn fs(i: Screen) -> @location(0) f32 {
  let size = vec2i(textureDimensions(occlusion));
  let full = vec2f(textureDimensions(depth));
  let at = vec2i(i.clip.xy);
  let z = lens.screen.z / max(textureLoad(depth, vec2i(i.uv * full), 0), 1e-6);
  var sum = 0.0;
  var total = 0.0;
  for (var y = -2; y <= 1; y++) { for (var x = -2; x <= 1; x++) {
    let q = clamp(at + vec2i(x, y), vec2i(0), size - 1);
    let zq = lens.screen.z / max(textureLoad(depth, vec2i((vec2f(q) + 0.5) / vec2f(size) * full), 0), 1e-6);
    let w = max(1.0 - abs(zq - z) / (0.04 * z + 0.05), 0.0) + 1e-4;
    sum += w * textureLoad(occlusion, q, 0).r;
    total += w;
  } }
  return sum / total;
}
