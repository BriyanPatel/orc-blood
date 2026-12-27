// The sun courier: a fox in a wool coat, with a leather pack, a scarf and boots. Every file is one stiff piece with its
// joint in the origin; the game swings them. Front is -z. Run: node starters/art/courier.mjs [name ...]
import { Model, loft, ball, lathe, through, noise, billows, dice, clamp, mix, ease, blend, hex, add, sub, mul, unit, cross, dot, turned, tau } from './sculpt.mjs';

const { sin, cos, abs, max, min, PI, hypot, floor, sqrt } = Math;
const want = process.argv.slice(2), make = (name, build) => { if (!want.length || want.includes(name)) { const m = new Model(name); m.save('arena', build(m) ?? {}); } };

const ORANGE = hex(0xd9701f), RUST = hex(0xa8430f), CREAM = hex(0xf3e2c4), DARK = hex(0x2b1a16), GOLDEN = hex(0xeb9a45);
const WOOL = hex(0x234a72), WOOL_DEEP = hex(0x152d4a), LINING = hex(0xc99a4a), LEATHER = hex(0x7a4522), LEATHER_DARK = hex(0x45260f), CANVAS = hex(0x5b4a3a), BRONZE = hex(0xe0a04a), SILK = hex(0x14a89a), SILK_DEEP = hex(0x0a6d6c), SOLE = hex(0x2a1c14), THREAD = hex(0xe9d3a4);

// ---- what things are made of. All in metres, from a place.
/** Fur: strands that run along v. `across` is how many metres one lies to the side. */
const fur = (base, across, along, { deep = 0.0016, light = 0.34 } = {}) => {
  const bend = noise(across * 30, along * 14, 3) * 0.012, a = across + bend;
  const fine = noise(a * 520, along * 26, 1), lock = noise(a * 150, along * 17, 5), clump = noise(a * 45, along * 11, 9);
  const k = fine * 0.45 + lock * 0.35 + clump * 0.2 - 0.5;
  return { c: base.map((v) => clamp(v * (1 + k * light * 2) + max(k, 0) * 0.10)), r: 0.92 - k * 0.1, h: k * deep * 2, o: 0.82 + 0.36 * clamp(k + 0.5) };
};
/** Wool cloth: a twill weave, a little fuzz, and soft folds that somebody asks for. */
const cloth = (base, a, b, fold = 0) => {
  const twill = sin((a + b) * 1500) * 0.5 + 0.5, thread = sin((a - b) * 900) * 0.5 + 0.5, worn = billows(a * 9, b * 9, 2, 4), fuzz = noise(a * 420, b * 420, 4);
  const k = 0.86 + twill * 0.10 + thread * 0.05 + (worn - 0.5) * 0.36 + (fuzz - 0.5) * 0.12 + fold * 0.10;
  return { c: base.map((v) => clamp(v * k + (worn > 0.62 ? (worn - 0.62) * 0.22 : 0))), r: 0.86 - worn * 0.1, h: twill * 0.0004 + fuzz * 0.0004 + fold * 0.010 };
};
const leather = (base, a, b, wear = 0) => {
  const grain = noise(a * 260, b * 260, 1), pore = noise(a * 640, b * 640, 6), patina = billows(a * 12, b * 12, 8, 4), crease = 1 - ease(0, 0.05, abs(billows(a * 16, b * 26, 12, 3) - 0.5));
  const k = 0.72 + patina * 0.55 + (grain - 0.5) * 0.16 - crease * 0.18;
  return { c: blend(base.map((v) => clamp(v * k)), hex(0xc08a52), clamp(wear + (patina - 0.6) * 0.5) * 0.7), r: clamp(0.5 - patina * 0.16 + crease * 0.2 + wear * 0.1, 0.25, 0.9), h: grain * 0.0007 + pore * 0.0003 - crease * 0.0012 };
};
const metal = (a, b, dent = 0) => { const s = noise(a * 90, b * 90, 2), t = noise(a * 700, b * 60, 3); return { c: BRONZE.map((v) => clamp(v * (0.82 + s * 0.3))), r: 0.24 + s * 0.16 + t * 0.06, m: 1, h: s * 0.0006 + dent }; };
/** A row of stitches: `off` from the line, `on` along it, in metres. Gives 0..1. */
const stitch = (off, on, long = 0.013) => (1 - ease(0.0012, 0.0026, abs(off))) * ease(0.18, 0.30, 0.5 - abs(((on / long) % 1 + 1) % 1 - 0.5) + 0.02);
const sewn = (l, off, on, long) => { const s = stitch(off, on, long), groove = 1 - ease(0.002, 0.006, abs(off)); return { ...l, c: blend(l.c, THREAD, s), h: (l.h ?? 0) - groove * 0.0014 + s * 0.0022, r: mix(l.r, 0.7, s) }; };
const seam = (l, off) => { const g = 1 - ease(0.0008, 0.004, abs(off)); return { ...l, c: l.c.map((v) => v * (1 - g * 0.45)), h: (l.h ?? 0) - g * 0.002 }; };
const strand = (root, tip) => (u, v) => { const n = noise(u * 26, v * 2.5, 1), c = blend(root, tip, ease(0.0, 0.75, v)); return { c: c.map((q) => clamp(q * (0.76 + n * 0.5))), r: 0.96, h: n * 0.001, o: 0.7 + v * 0.3 }; };
/** The strands lie on a small sheet far inside the body; only the locks show them. */
const strands = (s, root, tip, w = 60, h = 60) => s.sheet((u, v) => [u * 0.002, v * 0.002, 0.0], [1, 1], [w, h], strand(root, tip), { out: null, open: true });

/** Locks all over a body: `where(u, v, p, n)` says how likely, `way` which way they lie. */
function locks(s, at, count, seed, { long, wide, from, where = () => 1, way, middle = at.middle, sink = 0.006 }) {
  const r = dice(seed);
  for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
    const u = r(), v = r(), p = at(u, v), e = 0.004;
    let n = unit(cross(sub(at(u + e, v), at(u - e, v)), sub(at(u, min(v + e, 1)), at(u, max(v - e, 0)))));
    if (dot(n, sub(p, middle(v))) < 0) n = mul(n, -1);
    const pick = r(), size = r.of(0.7, 1.25), tone = r(), turn = r.of(-0.35, 0.35);
    if (pick > where(u, v, p, n)) continue;
    let w = way(u, v, p, n); w = unit(sub(w, mul(n, dot(w, n) - 0.22)));
    w = unit(add(w, mul(cross(n, w), turn)));
    const f = typeof from === 'function' ? from(u, v, p, tone) : from;
    s.hair(sub(p, mul(n, sink)), w, n, long * size, wide * size, f, tone);
    i++;
  }
}

// ---- head. The origin is where it sits on the neck; the nose is at -z.
const HEAD = [
  [0, 0.105, -0.398, 0.004, 0.004, 0.004], [0, 0.106, -0.392, 0.036, 0.026, 0.030], [0, 0.110, -0.360, 0.056, 0.038, 0.046], [0, 0.118, -0.300, 0.070, 0.050, 0.062],
  [0, 0.134, -0.225, 0.092, 0.068, 0.086], [0, 0.156, -0.150, 0.138, 0.096, 0.122], [0, 0.172, -0.070, 0.186, 0.132, 0.152], [0, 0.178, 0.015, 0.206, 0.152, 0.164],
  [0, 0.172, 0.095, 0.190, 0.150, 0.152], [0, 0.160, 0.160, 0.140, 0.120, 0.112], [0, 0.150, 0.200, 0.070, 0.060, 0.056], [0, 0.148, 0.210, 0.004, 0.004, 0.004],
];
const EYE = [0.094, 0.186, -0.172];
make('head', (m) => {
  const s = m.skin('fox_head', 1024, 1024), skull = loft(HEAD, { square: 2.15 });
  // sockets under the brow, cheeks, the bridge of the nose
  const shape = (u, v) => {
    const p = skull(u, v), n = unit(sub(p, skull.middle(v))), x = abs(p[0]);
    const eye = hypot((x - EYE[0]) / 0.052, (p[1] - EYE[1] + 0.004) / 0.040, (p[2] - EYE[2]) / 0.07), cheek = hypot((x - 0.165) / 0.09, (p[1] - 0.10) / 0.075, (p[2] + 0.06) / 0.10), brow = hypot((x - 0.085) / 0.06, (p[1] - 0.246) / 0.028, (p[2] + 0.150) / 0.06);
    return add(p, mul(n, -0.020 * (1 - ease(0.3, 1.2, eye)) + 0.018 * (1 - ease(0, 1, cheek)) + 0.012 * (1 - ease(0, 1, brow))));
  };
  shape.middle = skull.middle;
  const coat = (p) => {
    const x = abs(p[0]), y = p[1], z = p[2], wob = (noise(p[0] * 40, y * 40, z * 40) - 0.5) * 0.02;
    // cream below and on the cheeks, orange above, rust along the crown, dark round the eyes
    const line = z < -0.2 ? 0.118 + (x - 0.03) * 0.25 : mix(0.118, 0.135, ease(-0.2, 0.05, z)) + ease(0.09, 0.19, x) * 0.045;
    let c = blend(CREAM, ORANGE, ease(-0.012, 0.014, y - line + wob));
    c = blend(c, RUST, ease(0.05, 0, x + wob) * ease(0.16, 0.24, y) * 0.75);
    c = blend(c, GOLDEN, ease(0.215, 0.24, y) * ease(0.06, 0.10, x) * ease(0.02, -0.12, z) * 0.55);
    const eye = hypot((x - EYE[0]) / 0.056, (y - EYE[1]) / 0.036, (z - EYE[2]) / 0.075), tear = hypot((x - 0.052) / 0.020, (y - 0.158) / 0.022, (z + 0.235) / 0.05);
    c = blend(c, DARK, (1 - ease(0.78, 1.12, eye + wob * 4)) * 0.94);
    return blend(c, DARK, (1 - ease(0.6, 1.3, tear)) * 0.7);
  };
  const look = (u, v, p) => {
    const l = fur(coat(p), Math.atan2(p[1] - 0.16, p[0]) * 0.17, p[2], { deep: 0.0011 });
    const mouth = p[2] < -0.215 && p[2] > -0.392 ? 1 - ease(0.0015, 0.005, abs(p[1] - (0.094 - ease(-0.33, -0.22, p[2]) * -0.006))) : 0;
    const split = p[2] < -0.33 && p[1] < 0.108 ? 1 - ease(0.001, 0.003, abs(p[0])) : 0, k = max(mouth * ease(0.02, 0.03, abs(p[0])), split * ease(0.09, 0.094, p[1]));
    return { ...l, c: blend(l.c, DARK, k * 0.9), h: l.h - k * 0.004 };
  };
  const body = s.sheet(shape, [40, 34], [620, 560], look);
  // nose, eyes with lids
  s.sheet(ball([0, 0.121, -0.395], [0.031, 0.023, 0.022]), [14, 9], [90, 60], (u, v, p) => { const hole = hypot((abs(p[0]) - 0.014) / 0.008, (p[1] - 0.117) / 0.007); return { c: hex(0x17100f).map((c) => c * (0.8 + noise(p[0] * 500, p[1] * 500, p[2] * 500) * 0.5) * ease(0.5, 1.1, hole)), r: 0.26, h: noise(p[0] * 500, p[1] * 500, p[2] * 500) * 0.0006 - (1 - ease(0.5, 1.2, hole)) * 0.003 }; });
  for (const q of [-1, 1]) {
    const c = [q * EYE[0], EYE[1] - 0.001, EYE[2] + 0.004], ahead = unit([q * 0.30, 0.10, -1]);
    s.sheet(ball(c, 0.0385), [16, 12], [110, 80], (u, v, p) => {
      const d = hypot(...sub(unit(sub(p, c)), ahead)), a = Math.atan2(p[1] - c[1], p[0] - c[0]), ray = noise(a * 9, d * 6, 2);
      let e = hex(0xe9dcc6); e = blend(e, blend(hex(0x6b2c05), hex(0xffa51e), ease(0.76, 0.32, d) * (0.6 + ray * 0.6)), 1 - ease(0.76, 0.82, d));
      e = blend(e, hex(0x120a08), (1 - ease(0.32, 0.37, d)) + ease(0.74, 0.79, d) * (1 - ease(0.82, 0.90, d)) * 0.9);
      const spark = 1 - ease(0.07, 0.11, hypot(...sub(unit(sub(p, c)), unit(add(ahead, [0.16, 0.26, 0])))));
      return { c: blend(e, [1, 1, 1], spark), r: 0.07, h: 0 };
    });
    // the upper lid is a part of a slightly larger ball; it slants down to the nose and makes the look keen
    const lid = (k, lo, hi) => { const f = (u, v) => { const a = (u - 0.5) * PI * 1.25, b = mix(lo, hi, v) + (k > 0 ? -0.16 * sin(a) * -q : 0.05 * cos(a)), r = 0.0432, d = [sin(a) * cos(b), sin(b), -cos(a) * cos(b)]; return add(c, mul(turned(d, [0, -q * 0.38, 0]), r)); }; f.middle = () => c; return f; };
    s.sheet(lid(1, 0.24, 1.5), [12, 5], [100, 40], (u, v, p) => fur(blend(DARK, ORANGE, ease(0.42, 0.72, v)), u * 0.1, v * 0.05), { open: true });
    s.sheet(lid(-1, -1.4, -0.50), [12, 4], [100, 30], (u, v) => fur(blend(DARK, CREAM, ease(0.5, 0.15, v)), u * 0.1, v * 0.05), { open: true });
    // ears: a cupped leaf, fur outside, a soft hollow inside
    const base = [q * 0.118, 0.292, 0.012], lean = [0.16, -q * 0.34, -q * 0.30], tall = 0.285;
    const leaf = (behind) => { const f = (u, v) => { const a = u * 2 - 1, w = 0.092 * (1 - v ** 1.9) * (0.86 + 0.3 * sin(min(v * 2.4, PI))), cup = 0.062 * (1 - v * 0.75) * (1 - a * a); return add(base, turned([a * w, v * tall - 0.045 * (1 - a * a) * (1 - v), (behind ? cup + 0.012 * (1 - a * a) : cup - 0.004) - 0.03 + v * 0.03], lean)); }; f.middle = () => add(base, turned([0, tall * 0.4, behind ? -0.2 : 0.4], lean)); return f; };
    s.sheet(leaf(true), [12, 12], [110, 170], (u, v, p) => { const e = abs(u * 2 - 1); return fur(blend(blend(ORANGE, RUST, 0.35), DARK, ease(0.42, 0.62, v + e * 0.12 + noise(u * 14, v * 6, 1) * 0.1)), u * 0.16, v * 0.28); }, { open: true });
    s.sheet(leaf(false), [12, 12], [110, 170], (u, v) => { const e = abs(u * 2 - 1); const l = fur(blend(blend(hex(0x9a5a48), hex(0x5b2c25), v), CREAM, ease(0.35, 0.85, e) * ease(0.9, 0.5, v)), u * 0.16, v * 0.28, { deep: 0.001 }); return { ...l, c: l.c.map((c) => c * (0.7 + 0.3 * e)), o: 0.6 + 0.4 * e }; }, { open: true });
  }
  const cream = strands(s, hex(0xc99f6c), hex(0xffe8c2)), red = strands(s, hex(0x9a4310), hex(0xf08a35)), dark = strands(s, hex(0x1c100c), hex(0x5a3a2a));
  // a headband of leather with a bronze sun
  const band = (u, v) => { const a = u * tau, k = through([[0.206, 0.150], [0.206, 0.150]], 0), p = [cos(a) * 0.203, 0, sin(a) * 0.178]; return [p[0] * (1.02 + 0.03 * sin(v * PI)), 0.268 + (v - 0.5) * 0.040 + 0.012 * -sin(a), p[2] * (1.02 + 0.03 * sin(v * PI)) + 0.012]; };
  band.middle = () => [0, 0.268, 0.012];
  s.sheet(band, [40, 3], [600, 40], (u, v) => { let l = leather(LEATHER, u * 1.2, v * 0.04, ease(0.3, 0.5, abs(v - 0.5)) * 0.5); l = sewn(l, (v - 0.16) * 0.04, u * 1.2, 0.012); return sewn(l, (v - 0.84) * 0.04, u * 1.2, 0.012); });
  const badge = (u, v) => { const f = lathe([[0.001, 0.016], [0.016, 0.014], [0.018, 0.009], [0.030, 0.009], [0.034, 0.004], [0.034, -0.004]])(u, v), ray = 1 + 0.10 * cos(u * tau * 8) * ease(0.5, 0.8, v); return add([0, 0.283, -0.172], turned([f[0] * ray, f[1], f[2] * ray], [-1.36, 0, 0])); };
  s.sheet(badge, [32, 6], [120, 40], (u, v) => metal(u * 0.2, v * 0.05), { out: [0, 0.28, -0.12] });
  // cheeks, the back of the head, the chin, the tufts in the ears
  const back = (u, v, p) => [p[0] * 0.8, -0.35 - max(p[1] - 0.2, 0) * 2, 1];
  locks(s, shape, 900, 11, { long: 0.075, wide: 0.0105, from: (u, v, p) => p[1] < 0.15 + abs(p[0]) * 0.16 ? cream : red, way: back, where: (u, v, p) => p[2] < -0.10 || p[1] > 0.262 ? 0 : ease(0.10, 0.16, abs(p[0])) * ease(-0.12, -0.02, p[2]) + ease(0.06, 0.12, p[2]) });
  locks(s, shape, 460, 12, { long: 0.034, wide: 0.007, from: (u, v, p, t) => p[1] < 0.125 ? cream : red, way: back, where: (u, v, p) => p[2] > -0.05 || p[2] < -0.26 || hypot((abs(p[0]) - EYE[0]) / 0.07, (p[1] - EYE[1]) / 0.055) < 1 ? 0 : 0.8 });
  locks(s, shape, 260, 13, { long: 0.065, wide: 0.010, from: red, way: (u, v, p) => [p[0], 0.5, 1], where: (u, v, p) => p[1] > 0.285 && p[2] > -0.10 ? 1 : 0 });
  const r = dice(5);
  for (const q of [-1, 1]) for (let i = 0; i < 46; i++) { const side = r.of(-1, 1); s.hair([q * (0.118 + side * 0.05), 0.285 + r.of(0, 0.03), -0.014 + r.of(-0.012, 0.012)], [side * 0.5 + q * 0.25, 1, -0.15], [0, 0.2, -1], r.of(0.06, 0.13), 0.009, cream, r()); }
  return { far: 0.12, dark: 0.7 };
});

// ---- body. The origin is between the hips.
const BODY = [
  [0, -0.165, 0, 0.150, 0.130, 0.125], [0, -0.205, 0, 0.226, 0.206, 0.196], [0, -0.215, 0, 0.246, 0.226, 0.214], [0, -0.200, 0, 0.250, 0.229, 0.217], [0, -0.120, 0, 0.222, 0.198, 0.186], [0, -0.020, 0, 0.190, 0.160, 0.152],
  [0, 0.065, 0, 0.166, 0.128, 0.128], [0, 0.150, -0.004, 0.176, 0.126, 0.138], [0, 0.250, -0.008, 0.200, 0.132, 0.150], [0, 0.345, -0.004, 0.208, 0.130, 0.140], [0, 0.420, 0, 0.180, 0.114, 0.116], [0, 0.470, 0, 0.116, 0.092, 0.092], [0, 0.500, 0, 0.070, 0.065, 0.065], [0, 0.505, 0, 0.004, 0.004, 0.004],
];
make('coat', (m) => {
  const s = m.skin('courier_coat', 1024, 1024), form = loft(BODY, { square: 2.3 });
  const folds = (u, p) => { const a = u * tau, low = ease(0.05, -0.20, p[1]), waist = ease(0.10, 0, abs(p[1] - 0.07)); return low * (0.5 * sin(a * 9 + noise(a * 2, p[1] * 6) * 4) + 0.3 * sin(a * 17)) + waist * 0.35 * sin(a * 23 + p[1] * 60) + ease(0.2, 0.42, p[1]) * 0.35 * (billows(p[0] * 12, p[1] * 9, p[2] * 12, 3) - 0.5) * 2; };
  const cut = (u, v) => { const p = form(u, v), c = form.middle(v), k = 1 + 0.040 * folds(u, p) * ease(0.02, -0.18, p[1]); return [c[0] + (p[0] - c[0]) * k, p[1], c[2] + (p[2] - c[2]) * k]; };
  cut.middle = form.middle;
  const coat = (u, v, p) => {
    const a = u * tau, round = a * 0.2, y = p[1];
    if (v < 0.06) return cloth(LINING.map((c) => c * 0.4), round, y);
    let l = cloth(blend(WOOL, WOOL_DEEP, ease(0.0, -0.2, y) * 0.5 + (y > 0.44 ? 0.4 : 0)), round, y, folds(u, p));
    const front = p[2] < 0, x = p[0];
    // the hem in gold, its edge in cord, the seams and the buttoned front
    const hem = ease(-0.150, -0.156, y);
    if (hem > 0) { const zig = abs(((a * 7.0) % 1 + 1) % 1 - 0.5) * 2, on = ease(0.06, 0.12, abs((y + 0.178) / 0.016 - (zig - 0.5) * 1.5) - 0.25); const g = cloth(blend(LINING, SILK_DEEP, on), round * 1.4, y, folds(u, p)); l = { ...g, h: g.h + 0.0015 }; }
    l = sewn(l, y + 0.146, round, 0.014);
    if (front) {
      l = seam(l, x - 0.034 - y * 0.05); l = sewn(l, x - 0.026 - y * 0.05, y, 0.013);
      for (const b of [0.33, 0.24, 0.15]) for (const bx of [-0.030, 0.052]) { const d = hypot(x - bx - b * 0.05, y - b); if (d < 0.0135) { const f = metal(x, y); l = { ...f, h: 0.004 * (1 - ease(0.009, 0.0135, d)) - 0.002 * (1 - ease(0.002, 0.004, abs(hypot(x - bx - b * 0.05, y - b) - 0.006))) }; } else if (d < 0.019) l = { ...l, c: l.c.map((c) => c * 0.5) }; }
    } else l = seam(l, x);
    l = seam(l, (abs(x) - 0.128) * (y > 0.1 ? 1 : 9)); l = sewn(l, (abs(x) - 0.121) * (y > 0.1 ? 1 : 9), y, 0.013);
    // a yoke over the shoulders
    l = seam(l, y - 0.372 + abs(x) * 0.16); return sewn(l, y - 0.364 + abs(x) * 0.16, x, 0.013);
  };
  s.sheet(cut, [44, 34], [560, 520], coat);
  // the belt with its buckle, and the strap across the chest
  const ring = (y0, high, off) => { const f = (u, v) => { const y = y0 + (v - 0.5) * high; let t = 0.5; for (let i = 0, lo = 0.3, hi = 0.95; i < 18; i++) { t = (lo + hi) / 2; if (form.middle(t)[1] < y) lo = t; else hi = t; } const p = form(u, t), k = 1 + (off + 0.004 * sin(v * PI)) / hypot(p[0], p[2]); return [p[0] * k, y, p[2] * k]; }; f.middle = (v) => [0, y0 + (v - 0.5) * high, 0]; return f; };
  s.sheet(ring(0.052, 0.046, 0.010), [40, 4], [600, 48], (u, v) => { let l = leather(LEATHER_DARK, u * 1.1, v * 0.05, ease(0.32, 0.5, abs(v - 0.5)) * 0.6); l = sewn(l, (v - 0.14) * 0.046, u * 1.1, 0.012); return sewn(l, (v - 0.86) * 0.046, u * 1.1, 0.012); });
  const plate = (x, y, z, w, h, d, tilt) => { const b = loft([[0, 0, 0, 0.001, 0.001, 0.001], [0, 0, 0, w * 0.96, h * 0.96, h * 0.96], [0, 0, d * 0.3, w, h, h], [0, 0, d, w * 0.92, h * 0.92, h * 0.92], [0, 0, d, 0.001, 0.001, 0.001]], { square: 5 }); const f = (u, v) => add([x, y, z], turned(b(u, v), tilt)); f.middle = () => add([x, y, z], turned([0, 0, d * 0.5], tilt)); return f; };
  s.sheet(plate(0, 0.052, -0.148, 0.038, 0.032, 0.014, [0, 0, 0]), [20, 6], [90, 60], (u, v, p) => { const hole = max(abs(p[0]) / 0.024, abs(p[1] - 0.052) / 0.018); return hole < 1 && abs(p[0]) > 0.004 ? leather(LEATHER_DARK, p[0], p[1]) : metal(p[0], p[1], 0.001); });
  const across = (u, v) => { const t = u, a = t * tau, y = 0.225 + 0.205 * cos(a), side = sin(a); let k = 0.5; for (let i = 0, lo = 0.3, hi = 0.97; i < 16; i++) { k = (lo + hi) / 2; if (form.middle(k)[1] < y) lo = k; else hi = k; } const x = 0.135 * cos(a) + (v - 0.5) * 0.026, r = through(BODY, k), z = (side > 0 ? 1 : -1) * (side > 0 ? r[4] : r[5]) * sqrt(max(1 - abs(x / r[3]) ** 2.3, 0.02)); return [x, y - (v - 0.5) * 0.026, z * (abs(side) < 0.25 ? 0.6 + abs(side) * 1.6 : 1) + (side > 0 ? 1 : -1) * 0.012 + r[2]]; };
  s.sheet(across, [48, 3], [600, 36], (u, v) => { let l = leather(LEATHER, u * 1.4, v * 0.036, ease(0.3, 0.5, abs(v - 0.5)) * 0.5); l = sewn(l, (v - 0.15) * 0.036, u * 1.4, 0.012); return sewn(l, (v - 0.85) * 0.036, u * 1.4, 0.012); }, { out: [0, 0.225, 0] });
  // the pack: a soft box, its flap, two straps, a bronze sun and a rolled blanket on top
  const box = loft([[0, 0.055, 0.205, 0.01, 0.01, 0.01], [0, 0.060, 0.205, 0.108, 0.052, 0.050], [0, 0.085, 0.208, 0.128, 0.068, 0.070], [0, 0.180, 0.212, 0.136, 0.080, 0.080], [0, 0.280, 0.206, 0.132, 0.074, 0.074], [0, 0.325, 0.200, 0.116, 0.056, 0.062], [0, 0.335, 0.198, 0.01, 0.01, 0.01]], { square: 3.6 });
  s.sheet(box, [32, 16], [420, 260], (u, v, p) => { let l = leather(LEATHER, p[0] + p[2], p[1], ease(0.5, 0.85, abs(sin(u * tau * 2))) * 0.15 + ease(0.09, 0.06, p[1]) * 0.4); for (const q of [-1, 1]) l = sewn(seam(l, p[0] - q * 0.112), p[0] - q * 0.105, p[1], 0.014); return sewn(l, p[1] - 0.086, p[0] + p[2], 0.014); });
  const flap = (u, v) => { const x = (u - 0.5) * 0.262, t = v, y = mix(0.345, 0.150 + 0.045 * (abs(u - 0.5) * 2) ** 2.4, t), k = ease(0, 0.22, t); return [x * (1 - 0.06 * ease(0.8, 1, t)), y - (1 - k) * 0.012, mix(0.215, 0.300, sqrt(k)) - 0.024 * (abs(u - 0.5) * 2) ** 4 - 0.004 * t]; };
  s.sheet(flap, [16, 10], [240, 200], (u, v, p) => { const e = min(u, 1 - u, 1 - v) * 0.24; let l = leather(blend(LEATHER, hex(0x94592c), 0.5), p[0], p[1], ease(0.014, 0.0, e) * 0.8); l = sewn(l, e - 0.014, abs(p[0]) > 0.108 ? p[1] : p[0], 0.013); const d = hypot(p[0], p[1] - 0.245), a = Math.atan2(p[1] - 0.245, p[0]), sun = d < 0.018 || (d < 0.046 && d > 0.023 && abs(((a / tau * 12) % 1 + 1) % 1 - 0.5) < 0.30 * (1 - (d - 0.023) / 0.034)); return sun ? { c: l.c.map((c) => c * 0.42), r: 0.6, h: l.h - 0.003 } : l; }, { open: true, out: [0, 0.2, 0.1] });
  for (const q of [-1, 1]) {
    const strap = (u, v) => [q * 0.074 + (u - 0.5) * 0.026, mix(0.352, 0.105, v), mix(0.222, 0.309, sqrt(ease(0, 0.2, v))) - ease(0.75, 1, v) * 0.012];
    s.sheet(strap, [2, 12], [30, 200], (u, v) => { let l = leather(LEATHER_DARK, u * 0.026, v * 0.25, 0.1); l = sewn(l, (u - 0.18) * 0.026, v * 0.25, 0.012); return sewn(l, (u - 0.82) * 0.026, v * 0.25, 0.012); }, { open: true, out: [q * 0.074, 0.2, 0.1] });
    s.sheet(plate(q * 0.074, 0.150, 0.302, 0.021, 0.017, 0.010, [0, 0, 0]), [16, 5], [60, 40], (u, v, p) => abs(p[0] - q * 0.074) < 0.012 && abs(p[1] - 0.150) < 0.009 ? leather(LEATHER_DARK, p[0], p[1]) : metal(p[0], p[1]), {});
  }
  const roll = loft([[-0.165, 0.372, 0.214, 0.004, 0.004, 0.004], [-0.165, 0.372, 0.214, 0.046, 0.046, 0.046], [-0.158, 0.372, 0.214, 0.053, 0.053, 0.053], [-0.05, 0.374, 0.216, 0.055, 0.055, 0.055], [0.05, 0.372, 0.216, 0.054, 0.054, 0.054], [0.158, 0.372, 0.214, 0.053, 0.053, 0.053], [0.165, 0.372, 0.214, 0.046, 0.046, 0.046], [0.165, 0.372, 0.214, 0.004, 0.004, 0.004]].map((r) => r));
  const rolled = (u, v) => { const r = through([[0.004], [0.046], [0.053], [0.055], [0.055], [0.053], [0.046], [0.004]], v)[0], squeeze = 1 - 0.16 * (1 - ease(0.0, 0.045, abs(abs(v - 0.5) - 0.20))), a = u * tau, x = v < 0.14 ? -0.165 + 0.01 * ease(0.1, 0.14, v) : v > 0.86 ? 0.165 - 0.01 * ease(0.9, 0.86, v) : mix(-0.155, 0.155, (v - 0.14) / 0.72); return [x, 0.374 + cos(a) * r * squeeze, 0.214 + sin(a) * r * squeeze]; };
  rolled.middle = (v) => [mix(-0.12, 0.12, v), 0.374, 0.214];
  s.sheet(rolled, [18, 20], [160, 260], (u, v, p) => { const d = abs(abs(v - 0.5) - 0.20); if (d < 0.028) return sewn(leather(LEATHER_DARK, u * 0.3, v * 0.3, 0.1), (d - 0.020) * 0.34, u * 0.34, 0.012); const end = v < 0.1 || v > 0.9, spiral = end ? sin(hypot(p[1] - 0.374, p[2] - 0.214) * 520 + u * tau) : 0; const stripe = !end && abs(abs(v - 0.5) - 0.32) < 0.02; const l = cloth(stripe ? SILK : hex(0xcdb891), u * 0.34, v * 0.34, sin(u * tau * 3 + v * 9) * 0.3); return { ...l, c: l.c.map((c) => c * (1 - max(-spiral, 0) * 0.5)), h: l.h + spiral * 0.002 }; });
  // the scarf round the neck: two soft turns
  for (const [y, r, thick, tilt, seed] of [[0.452, 0.118, 0.040, 0.16, 1], [0.498, 0.100, 0.036, -0.12, 2]]) {
    const turn = (u, v) => { const a = u * tau, b = v * tau, t = thick * (1 + 0.16 * sin(a * 3 + seed) + 0.10 * sin(b * 4 + a * 5)); return [cos(a) * (r + cos(b) * t) * 1.10, y + sin(b) * t * 0.82 + cos(a + seed) * 0.008 + sin(a) * tilt * 0.12, sin(a) * (r + cos(b) * t)]; };
    const g = (u, v) => turn(u, v);
    s.sheet(g, [32, 10], [420, 90], (u, v) => { const f = sin(v * tau * 4 + noise(u * 20, v * 3, seed) * 5) * 0.6, l = cloth(blend(SILK, SILK_DEEP, ease(0.0, -0.8, f) * 0.6), u * 0.7, v * 0.24, f); const edge = abs(v - 0.25) < 0.045; return edge ? { ...cloth(LINING, u * 0.7, v * 0.24, f) } : { ...l, r: 0.62 }; }, { out: (v, u) => [cos(u * tau) * r * 1.10, y, sin(u * tau) * r] });
  }
  return { far: 0.16, dark: 0.75 };
});

// One length of the scarf's ends; the game hangs several behind each other. It begins in the origin and goes back.
make('scarf', (m) => {
  const s = m.skin('courier_scarf', 256, 256);
  for (const side of [1, -1]) {
    const at = (u, v) => [(u - 0.5) * 0.165, side * 0.0035 * sin(u * PI) + 0.010 * sin(u * tau * 1.5), v * 0.205];
    s.sheet(at, [8, 6], [240, 118], (u, v) => { const e = min(u, 1 - u), f = sin(u * tau * 3 + noise(u * 5, v * 0.01) * 3) * 0.5; let l = cloth(blend(SILK, SILK_DEEP, ease(0, -0.5, f) * 0.45), u * 0.165, v * 0.205, f * 0.4); if (e < 0.10) l = cloth(LINING, u * 0.165, v * 0.205); else if (e < 0.14) l = { ...l, c: l.c.map((c) => c * 0.6) }; return { ...l, r: 0.6 }; }, { open: true, out: (v, u) => [(u - 0.5) * 0.165, -side * 0.2, v * 0.205] });
  }
  return { far: 0.05, dark: 0.3 };
});

// ---- the tail, in three lengths that go back (+z) from their joints
const TAIL = [
  { rows: [[0, 0, -0.03, 0.01, 0.01, 0.01], [0, 0, 0.0, 0.040, 0.040, 0.040], [0, 0, 0.07, 0.052, 0.052, 0.052], [0, 0, 0.14, 0.074, 0.074, 0.074], [0, 0, 0.21, 0.094, 0.092, 0.092], [0, 0, 0.26, 0.080, 0.080, 0.080], [0, 0, 0.29, 0.01, 0.01, 0.01]], tip: () => 0 },
  { rows: [[0, 0, -0.06, 0.01, 0.01, 0.01], [0, 0, -0.03, 0.082, 0.080, 0.080], [0, 0, 0.04, 0.108, 0.104, 0.104], [0, 0, 0.12, 0.120, 0.115, 0.115], [0, 0, 0.20, 0.118, 0.112, 0.112], [0, 0, 0.25, 0.094, 0.090, 0.090], [0, 0, 0.28, 0.01, 0.01, 0.01]], tip: () => 0 },
  { rows: [[0, 0, -0.06, 0.01, 0.01, 0.01], [0, 0, -0.03, 0.098, 0.095, 0.095], [0, 0, 0.04, 0.108, 0.104, 0.104], [0, 0, 0.12, 0.090, 0.087, 0.087], [0, 0, 0.21, 0.056, 0.054, 0.054], [0, 0, 0.29, 0.024, 0.022, 0.022], [0, 0, 0.33, 0.003, 0.003, 0.003]], tip: (p) => ease(0.03, 0.07, p[2] + (noise(p[0] * 40, p[1] * 40, 1) - 0.5) * 0.09) },
];
TAIL.forEach(({ rows, tip }, i) => make(`tail${i + 1}`, (m) => {
  const s = m.skin(`fox_tail${i + 1}`, 512, 256), at = loft(rows);
  const colour = (p) => blend(blend(ORANGE, i === 0 ? RUST : GOLDEN, noise(p[0] * 12, p[1] * 12, p[2] * 8) * 0.5), CREAM, tip(p));
  s.sheet(at, [18, 12], [440, 180], (u, v, p) => fur(blend(colour(p), RUST, ease(-0.02, 0.09, p[1]) * 0.35 * (1 - tip(p))), u * 0.6, p[2], { deep: 0.002 }));
  const red = strands(s, hex(0x8f3c0d), hex(0xf2923e), 54), cream = strands(s, hex(0xcfa26c), hex(0xffe9c6), 54, 60);
  locks(s, at, i === 0 ? 260 : 620, 30 + i, { long: 0.095, wide: 0.0135, from: (u, v, p) => tip(p) > 0.5 ? cream : red, way: (u, v, p) => [p[0] * 0.8, p[1] * 0.8 - 0.05, 1], sink: 0.012 });
  return { far: 0.12, dark: 0.55 };
}));

// ---- arms and legs hang down (-y) from their joints
make('sleeve', (m) => {
  const s = m.skin('courier_sleeve', 512, 256);
  const at = loft([[0, 0.075, 0, 0.004, 0.004, 0.004], [0, 0.070, 0, 0.050, 0.050, 0.050], [0, 0.035, 0, 0.083, 0.083, 0.083], [0, -0.04, 0, 0.084, 0.082, 0.082], [0, -0.13, 0, 0.074, 0.074, 0.074], [0, -0.20, 0, 0.074, 0.074, 0.074], [0, -0.222, 0, 0.089, 0.089, 0.089], [0, -0.262, 0, 0.093, 0.093, 0.093], [0, -0.280, 0, 0.088, 0.088, 0.088], [0, -0.272, 0, 0.055, 0.055, 0.055]]);
  s.sheet(at, [22, 18], [500, 240], (u, v, p) => {
    const y = p[1], f = sin(y * 90 + sin(u * tau) * 3 + noise(u * 6, y * 20) * 4) * ease(-0.02, -0.12, y) * ease(-0.22, -0.18, y);
    if (y < -0.268 && v > 0.95) return cloth(LINING.map((c) => c * 0.4), u * 0.5, y);
    if (y < -0.214) { let l = cloth(LINING, u * 0.55, y); const zig = abs(((u * 12) % 1 + 1) % 1 - 0.5) * 2; if (abs((y + 0.246) / 0.014 - (zig - 0.5) * 1.6) < 0.35) l = cloth(SILK_DEEP, u * 0.55, y); return sewn(l, y + 0.224, u * 0.55, 0.013); }
    let l = cloth(WOOL, u * 0.5, y, f * 0.7); l = seam(l, (abs(u - 0.25) - 0.25) * 0.5); l = sewn(l, y - 0.022, u * 0.5, 0.013);
    return seam(l, y - 0.030);
  });
  return { far: 0.12, dark: 0.6 };
});
make('glove', (m) => {
  const s = m.skin('courier_glove', 512, 256);
  const arm = loft([[0, 0.05, 0, 0.004, 0.004, 0.004], [0, 0.045, 0, 0.044, 0.044, 0.044], [0, 0, 0, 0.056, 0.056, 0.056], [0, -0.05, 0, 0.056, 0.056, 0.056], [0, -0.062, 0, 0.066, 0.066, 0.066], [0, -0.12, 0, 0.060, 0.060, 0.060], [0, -0.185, 0, 0.052, 0.050, 0.050], [0, -0.196, 0, 0.044, 0.044, 0.044], [0, -0.23, 0, 0.044, 0.048, 0.048], [0, -0.235, 0, 0.004, 0.004, 0.004]]);
  s.sheet(arm, [20, 18], [330, 200], (u, v, p) => {
    const y = p[1];
    if (y < -0.056 && y > -0.192) { let l = leather(LEATHER, u * 0.36, y, ease(0.012, 0, min(-0.056 - y, y + 0.192)) * 0.7); l = sewn(l, y + 0.066, u * 0.36, 0.012); l = sewn(l, y + 0.182, u * 0.36, 0.012); for (const k of [-0.095, -0.150]) { const d = abs(y - k); if (d < 0.010) { l = leather(LEATHER_DARK, u * 0.36, y, 0.1); l.h += 0.003; if (abs(u - 0.75) < 0.05) l = metal(u, y, 0.004); } } return l; }
    return fur(blend(ORANGE, DARK, ease(0.0, -0.05, y)), u * 0.34, y);
  });
  // a paw: the ball of the hand, three fingers and a thumb, a little closed
  s.sheet(ball([0, -0.262, -0.006], [0.054, 0.052, 0.046]), [16, 10], [150, 90], (u, v, p) => fur(DARK, p[0], p[1]));
  for (const [x, z, l, k] of [[-0.032, -0.020, 0.062, 0], [0, -0.028, 0.070, 0], [0.032, -0.020, 0.062, 0], [0.046, 0.022, 0.048, 1], [-0.046, 0.022, 0.048, 1]]) {
    if (k && x < 0) continue;
    const f = loft([[x, -0.268, z, 0.004, 0.004, 0.004], [x, -0.272, z, 0.019, 0.021, 0.021], [x * 1.12, -0.272 - l * 0.45, z - 0.012, 0.020, 0.022, 0.022], [x * 1.12, -0.272 - l * 0.85, z - 0.002, 0.016, 0.017, 0.017], [x * 1.1, -0.272 - l, z + 0.008, 0.003, 0.003, 0.003]]);
    s.sheet(f, [9, 7], [64, 44], (u, v, p) => ({ ...fur(DARK, u * 0.12, p[1]), c: DARK.map((c) => c * (0.85 + 0.5 * noise(p[0] * 300, p[1] * 80, p[2] * 300))) }));
  }
  return { far: 0.1, dark: 0.7 };
});
make('thigh', (m) => {
  const s = m.skin('courier_trousers', 512, 256);
  const at = loft([[0, 0.07, 0, 0.004, 0.004, 0.004], [0, 0.065, 0, 0.055, 0.055, 0.055], [0, 0.02, 0, 0.096, 0.098, 0.098], [0, -0.08, 0, 0.103, 0.106, 0.104], [0, -0.19, 0, 0.092, 0.094, 0.090], [0, -0.28, 0.004, 0.082, 0.084, 0.080], [0, -0.35, 0.004, 0.080, 0.082, 0.082], [0, -0.40, 0, 0.066, 0.068, 0.068], [0, -0.41, 0, 0.004, 0.004, 0.004]]);
  s.sheet(at, [20, 18], [500, 240], (u, v, p) => {
    const y = p[1], a = u * tau, f = sin(y * 70 + sin(a) * 2.5 + noise(u * 7, y * 14) * 5) * (ease(-0.2, -0.34, y) + ease(-0.08, 0.02, y)) * 0.8;
    let l = cloth(blend(CANVAS, hex(0x3d3026), ease(-0.1, -0.4, y) * 0.5), u * 0.6, y, f); l = sewn(seam(l, (abs(u - 0.5) - 0.5) * 0.6), (abs(u - 0.5) - 0.485) * 0.6, y, 0.013);
    // a knee patch of leather
    const knee = max(abs(u - 0.75) * 0.6 / 0.060, abs(y + 0.300) / 0.062); if (knee < 1) { l = leather(LEATHER, u * 0.6, y, 0.25); l.h += 0.003; l = sewn(l, (1 - knee) * 0.06 - 0.009, abs(u - 0.75) * 0.6 / 0.06 > abs(y + 0.3) / 0.062 ? y : u * 0.6, 0.012); }
    return l;
  });
  return { far: 0.12, dark: 0.55 };
});
make('boot', (m) => {
  const s = m.skin('courier_boot', 512, 512);
  // the shaft; then the foot, which goes forward
  const shaft = loft([[0, 0.05, 0.002, 0.004, 0.004, 0.004], [0, 0.03, 0.002, 0.070, 0.074, 0.074], [0, 0.045, 0, 0.094, 0.098, 0.098], [0, 0.030, 0, 0.102, 0.105, 0.105], [0, -0.030, 0, 0.100, 0.102, 0.102], [0, -0.045, 0, 0.082, 0.086, 0.086], [0, -0.14, 0.004, 0.076, 0.086, 0.076], [0, -0.23, 0.008, 0.066, 0.076, 0.066], [0, -0.30, 0.008, 0.068, 0.078, 0.070], [0, -0.34, 0.006, 0.070, 0.080, 0.074], [0, -0.345, 0, 0.004, 0.004, 0.004]]);
  s.sheet(shaft, [22, 22], [480, 230], (u, v, p) => {
    const y = p[1], wrinkle = sin(y * 105 + sin(u * tau) * 2.2 + noise(u * 5, y * 12) * 5) * ease(-0.18, -0.24, y) * 0.8;
    let l = leather(blend(LEATHER, LEATHER_DARK, y > -0.04 ? 0.1 : 0.45), u * 0.5, y, ease(0.02, 0.045, y) * 0.5 + (y < -0.045 && y > -0.06 ? 0.2 : 0));
    l.h += wrinkle * 0.003; l.c = l.c.map((c) => c * (1 + wrinkle * 0.14));
    l = sewn(l, y + 0.028, u * 0.6, 0.013); l = seam(l, (abs(u - 0.25)) * 0.5); l = sewn(l, (abs(u - 0.25) - 0.016) * 0.5, y, 0.013);
    for (const k of [-0.095, -0.165, -0.262]) if (abs(y - k) < 0.0125) { l = leather(LEATHER_DARK, u * 0.5, y, 0.25); l.h += 0.004; l = sewn(l, abs(y - k) - 0.0085, u * 0.5, 0.010); const q = abs(u - 0.02) * 0.5; if (q < 0.016) l = metal(u, y, q < 0.009 && abs(y - k) < 0.007 ? 0.001 : 0.005); }
    return l;
  });
  const foot = loft([[0, -0.335, 0.088, 0.004, 0.004, 0.004], [0, -0.334, 0.082, 0.052, 0.046, 0.040], [0, -0.330, 0.050, 0.068, 0.050, 0.060], [0, -0.326, -0.010, 0.070, 0.054, 0.076], [0, -0.334, -0.080, 0.074, 0.046, 0.058], [0, -0.340, -0.150, 0.078, 0.040, 0.046], [0, -0.344, -0.205, 0.066, 0.036, 0.036], [0, -0.350, -0.240, 0.034, 0.028, 0.020], [0, -0.352, -0.246, 0.004, 0.004, 0.004]], { square: 2.5 });
  s.sheet(foot, [22, 18], [480, 180], (u, v, p) => { const z = p[2]; let l = leather(blend(LEATHER, LEATHER_DARK, 0.35), p[0], z, ease(-0.17, -0.24, z) * 0.55 + ease(0.0, 0.03, -0.35 - p[1]) * 0.3); l = sewn(seam(l, z + 0.140 - abs(p[0]) * 0.35), z + 0.132 - abs(p[0]) * 0.35, p[0], 0.011); const w = sin(z * 130) * ease(-0.12, -0.09, z) * ease(-0.02, -0.05, z); l.h += w * 0.002; return l; });
  const sole = loft([[0, -0.378, 0.096, 0.004, 0.004, 0.004], [0, -0.378, 0.092, 0.056, 0.020, 0.018], [0, -0.378, 0.040, 0.074, 0.022, 0.020], [0, -0.376, -0.020, 0.066, 0.018, 0.018], [0, -0.380, -0.090, 0.080, 0.018, 0.017], [0, -0.380, -0.160, 0.084, 0.018, 0.017], [0, -0.379, -0.225, 0.066, 0.018, 0.016], [0, -0.378, -0.256, 0.030, 0.014, 0.012], [0, -0.377, -0.260, 0.004, 0.004, 0.004]], { square: 5 });
  s.sheet(sole, [20, 14], [480, 70], (u, v, p) => { const l = leather(SOLE, p[2], p[1] + p[0]); const rim = p[1] > -0.372; return rim ? sewn({ ...l, c: hex(0x6a4527).map((c) => c * (0.8 + noise(p[0] * 60, p[2] * 60) * 0.4)) }, (abs(u - 0.5) > 0.25 ? 0.003 : 0.003), p[2], 0.010) : l; });
  return { far: 0.12, dark: 0.65 };
});
