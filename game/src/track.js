// The Lantern Bay circuit: a sunset causeway loop around a lagoon, built
// from projected road segments. Each segment carries its curve, height,
// roadside sprites, item orbs and any dropped slicks.
import { SEG_LEN, RUMBLE, ROAD_W, makeRng, easeIn, easeInOut } from './config.js';

const CURVE = { none: 0, easy: 2, med: 4, hard: 6 };
const HILL = { none: 0, low: 20, med: 40, high: 60 };
const LEN = { short: 25, med: 50, long: 75 };

// [enter, hold, leave, curve, hill] — a lap of straights, sweepers, a
// hairpin round the lighthouse and a climb over the causeway bridge.
const SECTIONS = [
  [LEN.med, LEN.med, LEN.med, CURVE.none, HILL.none],     // start straight
  [LEN.med, LEN.med, LEN.med, CURVE.easy, HILL.low],      // lagoon sweeper
  [LEN.short, LEN.short, LEN.short, -CURVE.med, HILL.none],
  [LEN.long, LEN.long, LEN.long, CURVE.med, HILL.med],    // palm esses climb
  [LEN.med, LEN.med, LEN.med, -CURVE.easy, -HILL.low],
  [LEN.short, LEN.med, LEN.short, -CURVE.hard, HILL.none],// lighthouse hairpin
  [LEN.med, LEN.med, LEN.med, CURVE.easy, HILL.high],     // bridge climb
  [LEN.long, LEN.med, LEN.long, -CURVE.med, -HILL.med],   // causeway descent
  [LEN.short, LEN.short, LEN.short, CURVE.hard, HILL.none],
  [LEN.med, LEN.long, LEN.med, -CURVE.easy, HILL.low],    // market straight
  [LEN.med, LEN.med, LEN.med, CURVE.med, -HILL.low],      // final bend home
];

export function buildTrack() {
  const segments = [];
  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], orbs: [], slicks: [], cars: [],
      fog: 0, clip: 0, looped: false,
      color: Math.floor(n / RUMBLE) % 2 ? 'B' : 'A',
    });
  };
  const lastY = (segs) => (segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y);
  const addRoad = (enter, hold, leave, curve, y) => {
    const startY = lastY(segments), endY = startY + y * SEG_LEN, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };
  for (const s of SECTIONS) addRoad(...s);
  // Flatten the run back to the start line so the loop joins seamlessly.
  const flat = 30, base = segments.length - flat, y0 = segments[base].p1.world.y;
  for (let n = 0; n < flat; n++) {
    const seg = segments[base + n], t = (n + 1) / flat;
    seg.p2.world.y = easeInOut(y0, 0, t);
    if (n + 1 < flat) segments[base + n + 1].p1.world.y = seg.p2.world.y;
  }
  segments[0].p1.world.y = 0;

  const trackLength = segments.length * SEG_LEN;
  decorate(segments);
  return { segments, trackLength, minimap: minimapPath(segments) };
}

// Roadside dressing: palms, glowing lanterns, umbrellas, signs, crowds and
// the start gantry — placed deterministically so screenshots reproduce.
function decorate(segments) {
  const rng = makeRng(4242);
  const put = (i, type, offset, scale = 1) =>
    segments[((i % segments.length) + segments.length) % segments.length]
      .sprites.push({ type, offset, scale });
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (i % 6 === 0) put(i, 'lantern', -1.55);
    if (i % 6 === 3) put(i, 'lantern', 1.55);
    if (i % 9 === 4) put(i, 'palm', rng() < 0.5 ? -2.4 - rng() : 2.4 + rng(), 0.9 + rng() * 0.5);
    if (i % 23 === 11) put(i, 'umbrella', (rng() < 0.5 ? -1 : 1) * (3 + rng() * 1.6));
    if (i % 31 === 17) put(i, 'sign', rng() < 0.5 ? -1.9 : 1.9);
    if (Math.abs(seg.curve) >= 4 && i % 4 === 0)
      put(i, 'chevron', seg.curve > 0 ? -1.75 : 1.75);
    if (i % 47 === 30) put(i, 'stall', rng() < 0.5 ? -3.4 : 3.4);
  }
  // Start/finish: gantry over the line, grandstands and crowd both sides.
  put(6, 'gantry', 0, 1);
  for (let i = -14; i < 22; i += 4) { put(i, 'crowd', -3.1); put(i + 2, 'crowd', 3.1); }
  put(-8, 'grandstand', -4.6); put(6, 'grandstand', 4.6); put(16, 'grandstand', -4.6);
  // The lighthouse guards the hairpin; balloons drift over the lagoon.
  const hairpin = segments.findIndex((s, i) => i > 200 && s.curve <= -5.5);
  if (hairpin > 0) put(hairpin + 14, 'lighthouse', -5.2, 1.6);
  put(120, 'balloon', -7, 1.4); put(300, 'balloon', 8, 1.2); put(520, 'balloon', -9, 1.7);
  // Item orbs: rows of four floating lanterns across the asphalt.
  const orbRows = [40, 130, 235, 340, 455, 560, 660, 780, 900, 1030, 1160, 1290, 1420, 1530];
  for (const at of orbRows) {
    const seg = segments[at % segments.length];
    for (const off of [-0.66, -0.22, 0.22, 0.66])
      seg.orbs.push({ offset: off, taken: 0 });
  }
}

// The circuit map: a closed spline through hand-placed corners (start
// straight at the bottom, lighthouse hairpin top-left), sampled once per
// segment so kart dots sit at their true lap fraction.
function minimapPath(segments) {
  const ctrl = [
    [0.46, 0.96], [0.5, 0.72], [0.74, 0.56], [0.92, 0.36], [0.8, 0.14],
    [0.56, 0.24], [0.4, 0.07], [0.18, 0.16], [0.1, 0.4], [0.3, 0.54],
    [0.2, 0.78], [0.32, 0.96],
  ];
  const pts = [], M = ctrl.length;
  for (let i = 0; i < segments.length; i++) {
    const t = (i / segments.length) * M, j = Math.floor(t), u = t - j;
    const p = (k) => ctrl[((j + k) % M + M) % M];
    const [p0, p1, p2, p3] = [p(-1), p(0), p(1), p(2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u
      + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    pts.push({ x: cr(p0[0], p1[0], p2[0], p3[0]), y: cr(p0[1], p1[1], p2[1], p3[1]) });
  }
  return pts;
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const i = Math.floor(z / SEG_LEN) % n;
  return track.segments[i < 0 ? i + n : i];
}
export const wrapZ = (track, z) => ((z % track.trackLength) + track.trackLength) % track.trackLength;
export { ROAD_W };
