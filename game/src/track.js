// Track building: projected segments around a lagoon causeway at sunset.
import { SEG_LEN, RUMBLE, easeIn, easeInOut, makeRng } from './config.js';

const LEN = { short: 25, med: 50, long: 75 };
const CURVE = { easy: 2, med: 4, hard: 6 };
const HILL = { low: 20, med: 40, high: 60 };

// [enter, hold, leave, curve, hill] — start straight, sweeping bends, the
// lighthouse hairpin, a high bridge, then back to the gantry.
const SECTIONS = [
  [LEN.med, LEN.med, LEN.med, 0, 0],
  [LEN.med, LEN.med, LEN.med, CURVE.easy, HILL.low],
  [LEN.short, LEN.short, LEN.short, -CURVE.med, 0],
  [LEN.long, LEN.long, LEN.long, CURVE.med, HILL.med],
  [LEN.med, LEN.med, LEN.med, -CURVE.easy, -HILL.low],
  [LEN.short, LEN.med, LEN.short, -CURVE.hard, 0],
  [LEN.med, LEN.med, LEN.med, CURVE.easy, HILL.high],
  [LEN.long, LEN.med, LEN.long, -CURVE.med, -HILL.med],
  [LEN.short, LEN.short, LEN.short, CURVE.hard, 0],
  [LEN.med, LEN.long, LEN.med, -CURVE.easy, HILL.low],
  [LEN.med, LEN.med, LEN.med, CURVE.med, -HILL.low],
];

const ORB_ROWS = [40, 130, 235, 340, 455, 560, 660, 780, 900, 1030, 1160, 1290, 1420, 1530];

// Closed Catmull-Rom control points for the HUD minimap (x, y in 0..1).
const MAP_POINTS = [
  [0.46, 0.96], [0.5, 0.72], [0.74, 0.56], [0.92, 0.36], [0.8, 0.14], [0.56, 0.24],
  [0.4, 0.07], [0.18, 0.16], [0.1, 0.4], [0.3, 0.54], [0.2, 0.78], [0.32, 0.96],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t
    + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
    + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

export function buildTrack() {
  const segments = [];
  let y = 0;
  const lastY = () => (segments.length ? segments[segments.length - 1].p2.world.y : 0);

  function addSegment(curve, nextY) {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y: nextY, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], orbs: [], slicks: [], fog: 0, clip: 0, looped: false,
      color: Math.floor(n / RUMBLE) % 2 === 0 ? 'A' : 'B',
    });
  }
  function addRoad(enter, hold, leave, curve, hill) {
    const startY = lastY();
    const endY = startY + hill * SEG_LEN;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    y = endY;
  }
  for (const s of SECTIONS) addRoad(...s);

  // Ease the elevation back to zero over the final stretch so the grid and
  // the start/finish line sit level instead of atop a cliff.
  const flatFrom = segments.length - 160;
  for (let n = flatFrom; n < segments.length; n++) {
    const t = (n - flatFrom) / 160;
    const ease = 1 - t * t * (3 - 2 * t);
    segments[n].p1.world.y *= ease;
    const t2 = (n - flatFrom + 1) / 160;
    segments[n].p2.world.y *= 1 - t2 * t2 * (3 - 2 * t2);
  }
  segments[segments.length - 1].p2.world.y = 0;

  decorate(segments);
  const trackLength = segments.length * SEG_LEN;

  // Minimap: sample the spline once per segment; a kart dot is its lap fraction.
  const minimap = segments.map((seg) => {
    const f = (seg.index / segments.length) * MAP_POINTS.length;
    const i = Math.floor(f) % MAP_POINTS.length;
    const p = (k) => MAP_POINTS[(i + k + MAP_POINTS.length) % MAP_POINTS.length];
    return catmull(p(-1), p(0), p(1), p(2), f - Math.floor(f));
  });

  return { segments, trackLength, minimap };
}

function decorate(segments) {
  const rng = makeRng(4242);
  const N = segments.length;
  const add = (index, kind, offset, scale = 1) => {
    segments[((index % N) + N) % N].sprites.push({ kind, offset, scale });
  };

  for (let i = 0; i < N; i++) {
    const seg = segments[i];
    if (i % 6 === 0) add(i, 'lantern', (i / 6) % 2 === 0 ? -1.55 : 1.55, 1);
    if (i % 9 === 4) add(i, 'palm', (rng() < 0.5 ? -1 : 1) * (2.4 + rng()), 0.9 + rng() * 0.5);
    if (i % 23 === 11) add(i, 'umbrella', (rng() < 0.5 ? -1 : 1) * (2.2 + rng() * 0.8), 1);
    if (i % 31 === 17) add(i, 'sign', (i % 62 === 17 ? -1.9 : 1.9), 1);
    if (Math.abs(seg.curve) >= 4 && i % 4 === 0) add(i, 'chevron', seg.curve > 0 ? -1.75 : 1.75, 1);
    if (i % 47 === 30) add(i, 'stall', (rng() < 0.5 ? -1 : 1) * 3.4, 1);
  }

  add(6, 'gantry', 0, 1);
  for (let i = -14; i <= 22; i += 4) {
    add(i, 'crowd', -3.1, 1);
    add(i + 2, 'crowd', 3.1, 1);
  }
  add(-8, 'grandstand', -4.6, 1);
  add(6, 'grandstand', 4.6, 1);
  add(16, 'grandstand', -4.6, 1);

  const hairpin = segments.findIndex((s, i) => i > 200 && s.curve <= -5.5);
  if (hairpin > 0) add(hairpin + 14, 'lighthouse', -5.2, 1.6);
  add(120, 'balloon', -7, 1);
  add(300, 'balloon', 8, 1);
  add(520, 'balloon', -9, 1);

  for (const row of ORB_ROWS) {
    for (const offset of [-0.66, -0.22, 0.22, 0.66]) {
      segments[row].orbs.push({ offset, taken: 0 });
    }
  }
}

export function wrapZ(z, trackLength) {
  return ((z % trackLength) + trackLength) % trackLength;
}
export function findSegment(segments, z) {
  const trackLength = segments.length * SEG_LEN;
  return segments[Math.floor(wrapZ(z, trackLength) / SEG_LEN) % segments.length];
}
