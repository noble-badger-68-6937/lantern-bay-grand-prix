// Lantern Bay Grand Prix — shared constants, palette and the seeded RNG.
// A sunset island-causeway kart racer: eight karts, three laps, floating
// lantern orbs that hand out turbos, shields, slicks and rockets.

export const TITLE = 'Lantern Bay Grand Prix';
export const LAPS = 3;
export const FIELD = 8;                 // player + 7 rivals

// --- pseudo-3D road geometry (units are world units along the track) ---
export const SEG_LEN = 200;             // length of one road segment
export const RUMBLE = 3;                // segments per rumble-strip band
export const ROAD_W = 2100;             // half-width of the asphalt
export const LANES = 3;
export const CAM_H = 1150;              // camera height above the road
export const CAM_DEPTH = 0.84;          // 1 / tan(fov/2)
export const DRAW_DIST = 110;           // segments drawn ahead
export const FOG_DENSITY = 4.2;
export const CENTRIFUGAL = 0.31;        // curve push at full speed
export const PLAYER_Z = CAM_H * CAM_DEPTH;

// --- kart physics ---
export const MAX_SPEED = SEG_LEN * 62;  // 12 400 u/s ≈ 186 km/h on the HUD
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED * 0.95;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -MAX_SPEED * 0.85;
export const OFFROAD_LIMIT = MAX_SPEED / 3.4;
export const STEER = 2.35;              // lateral units per second at speed
export const DRIFT_STEER = 3.6;
export const BOOST_SPEED = MAX_SPEED * 1.32;
export const KMH = 186 / MAX_SPEED;     // HUD speedometer scale

// --- items handed out by the lantern orbs ---
export const ITEMS = {
  turbo:  { name: 'Chili Turbo',  icon: '🌶', color: '#ff5a3c', blurb: 'A burst of flame' },
  shield: { name: 'Bubble Shield', icon: '🫧', color: '#59d7ff', blurb: 'Blocks one hit' },
  slick:  { name: 'Ink Slick',    icon: '🖤', color: '#8a6cff', blurb: 'Drop it behind you' },
  rocket: { name: 'Lantern Rocket', icon: '🚀', color: '#ffb03a', blurb: 'Homes on the kart ahead' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// --- the field: original drivers, kart liveries and temperaments ---
export const RACERS = [
  { name: 'You',   body: '#ff6b4a', trim: '#ffe9d6', helmet: '#fff3e0', skill: 1.0,  home: 0 },
  { name: 'Mika',  body: '#2ec4b6', trim: '#eafffb', helmet: '#0b5563', skill: 0.985, home: -0.45 },
  { name: 'Pesto', body: '#7ac74f', trim: '#f4ffe8', helmet: '#2d5016', skill: 0.965, home: 0.5 },
  { name: 'Juno',  body: '#ffb03a', trim: '#fff6e0', helmet: '#7a3b00', skill: 0.975, home: -0.15 },
  { name: 'Bram',  body: '#5a7bff', trim: '#e8eeff', helmet: '#16235c', skill: 0.955, home: 0.25 },
  { name: 'Sable', body: '#b45cff', trim: '#f7eaff', helmet: '#34104f', skill: 0.98,  home: -0.6 },
  { name: 'Tiko',  body: '#ff4a8a', trim: '#ffeaf3', helmet: '#5c1030', skill: 0.95,  home: 0.62 },
  { name: 'Wren',  body: '#ffd23f', trim: '#fffbe0', helmet: '#5c4a00', skill: 0.94,  home: 0.05 },
];

// --- sunset palette ---
export const PAL = {
  skyTop: '#2b2a6b', skyMid: '#7a3d8f', skyLow: '#e85d75', horizon: '#ffb36b',
  sun: '#ffe9a8', sea: '#1b7f8c', seaDeep: '#125e73',
  sandA: '#f2cf9a', sandB: '#eabf83', grassA: '#3fae7a', grassB: '#359a6b',
  roadA: '#4a4e69', roadB: '#454961', lane: '#ffe9d6',
  rumbleA: '#ff6b4a', rumbleB: '#fff3e0', ink: '#1d1b3a', cream: '#fff6e8',
  coral: '#ff6b4a', teal: '#2ec4b6', gold: '#ffb03a',
};

// Deterministic RNG so races, scenery and demo shots reproduce exactly.
export function makeRng(seed = 20261222) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeIn = (a, b, t) => a + (b - a) * t * t;
export const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (w1 + w2) / 2 * pct;
  return Math.abs(x1 - x2) < half;
};
export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}
