// Lantern Bay Grand Prix — shared constants, racers, items and helpers.
export const TITLE = 'Lantern Bay Grand Prix';
export const LAPS = 3;
export const FIELD = 8;

export const SEG_LEN = 200;
export const RUMBLE = 3;
export const ROAD_W = 2100;
export const CAM_H = 1150;
export const CAM_DEPTH = 0.84;
export const DRAW_DIST = 110;
export const FOG_DENSITY = 4.2;
export const CENTRIFUGAL = 0.31;
export const PLAYER_Z = CAM_H * CAM_DEPTH;

export const MAX_SPEED = SEG_LEN * 62; // 12400, shown as about 186 km/h
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -0.95 * MAX_SPEED;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -0.85 * MAX_SPEED;
export const OFFROAD_LIMIT = MAX_SPEED / 3.4;
export const STEER = 2.35;
export const DRIFT_STEER = 3.6;
export const BOOST_SPEED = 1.32 * MAX_SPEED;

export const ITEMS = {
  turbo:  { id: 'turbo',  icon: '🌶', name: 'Chili Turbo',    blurb: 'A fiery 1.7 s boost' },
  shield: { id: 'shield', icon: '🫧', name: 'Bubble Shield',  blurb: 'Blocks one hit for 9 s' },
  slick:  { id: 'slick',  icon: '🖤', name: 'Ink Slick',      blurb: 'Drop it behind you' },
  rocket: { id: 'rocket', icon: '🚀', name: 'Lantern Rocket', blurb: 'Homes on the kart ahead' },
};

// Player first, then the seven rivals. skill scales top speed; home is the
// lateral offset each rival gravitates toward on a straight.
export const RACERS = [
  { name: 'You',   body: '#ff6b4a', trim: '#fff6e8', helmet: '#ffd23f', skill: 1.0,   home: 0 },
  { name: 'Mika',  body: '#12b5a5', trim: '#073b4c', helmet: '#e0fbfc', skill: 0.985, home: -0.34 },
  { name: 'Pesto', body: '#43aa3f', trim: '#fff3b0', helmet: '#1b4332', skill: 0.972, home: 0.3 },
  { name: 'Juno',  body: '#f4a261', trim: '#7f4f24', helmet: '#ffe8d6', skill: 0.978, home: 0.12 },
  { name: 'Bram',  body: '#4361ee', trim: '#caf0f8', helmet: '#03045e', skill: 0.962, home: -0.14 },
  { name: 'Sable', body: '#8338ec', trim: '#ffbe0b', helmet: '#240046', skill: 0.968, home: 0.44 },
  { name: 'Tiko',  body: '#ef476f', trim: '#ffffff', helmet: '#6a040f', skill: 0.952, home: -0.46 },
  { name: 'Wren',  body: '#ffd23f', trim: '#3a86ff', helmet: '#fb5607', skill: 0.94,  home: 0.02 },
];

export const PAL = {
  skyTop: '#2b2a6b', skyMid: '#7a3d8f', skyLow: '#e85d75', horizon: '#ffb36b',
  sea: '#1b7f8c', seaDeep: '#14616e', sand: '#f2cf9a', sandAlt: '#eabf83',
  grass: '#3fae7a', grassAlt: '#359a6b', road: '#4a4e69', roadAlt: '#454961',
  rumbleA: '#ff6b4a', rumbleB: '#fff6e8', lane: '#ffe8c2',
  ink: '#1d1b3a', cream: '#fff6e8', fog: '#e88a7a',
};

// Deterministic seeded generator so track decoration and item draws repeat.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const rng = makeRng(20261222);

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeIn = (a, b, t) => a + (b - a) * t * t;
export const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
export function overlap(x1, w1, x2, w2, pct = 1) {
  const half = pct / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
}

export function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
