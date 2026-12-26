// What every step of a picture knows. Stands before the other texts. Places are relative to the camera in metres, depth
// is reversed (0 is far away), light is linear and may be brighter than 1. After a change: node kit/plain/make-shader.mjs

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
  // its colour, and how many lamps there are
  nebula: vec4f,
  // width, height, and one divided by each
  size: vec4f,
  // two for each lamp: its place and reach, its light
  lamps: array<vec4f, 16>,
}
@group(0) @binding(0) var<uniform> frame: Frame;

