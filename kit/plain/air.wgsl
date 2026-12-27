// The air between here and there, instead of the sun package's: squared, so that near things keep all their colour and only
// the distance fades. Behind frame.wgsl and the sun's functions. After a change: node kit/plain/make-shader.mjs

fn haze_at(place: vec3f) -> f32 {
  let far = length(place) * frame.more.y;
  return 1.0 - exp(-far * far);
}
fn in_haze(color: vec3f, place: vec3f) -> vec3f { return mix(color, haze_color(normalize(place)), haze_at(place)); }
