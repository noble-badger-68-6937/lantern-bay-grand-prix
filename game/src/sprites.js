// Every picture in Lantern Bay is painted here onto offscreen canvases:
// the eight karts (rear three-quarter view), palms, lanterns, crowds, the
// start gantry, grandstands, lighthouse and balloons. No image files.
import { RACERS, PAL, makeRng } from './config.js';

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(255, v * f)));
  return `rgb(${c.join(',')})`;
};

// --- a kart seen from behind: fat rear tyres, spoiler, driver, exhausts ---
function paintKart(racer, number) {
  const [c, g] = canvas(260, 200);
  const { body, trim, helmet } = racer;
  g.fillStyle = 'rgba(20,16,50,0.35)';                       // ground shadow
  g.beginPath(); g.ellipse(130, 182, 108, 15, 0, 0, 7); g.fill();
  const wheel = (x, y, w, h) => {
    g.fillStyle = '#22223a'; rr(g, x, y, w, h, 12); g.fill();
    g.fillStyle = '#343452'; rr(g, x + 4, y + 5, w - 8, h - 16, 9); g.fill();
    g.fillStyle = trim; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w * 0.24, h * 0.24, 0, 0, 7); g.fill();
    g.fillStyle = '#22223a'; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w * 0.1, h * 0.1, 0, 0, 7); g.fill();
  };
  wheel(8, 96, 52, 84); wheel(200, 96, 52, 84);              // rear tyres
  wheel(38, 118, 34, 54); wheel(188, 118, 34, 54);           // front tyres
  g.fillStyle = shade(body, 0.72); rr(g, 52, 108, 156, 58, 16); g.fill();  // chassis
  const grad = g.createLinearGradient(0, 60, 0, 170);
  grad.addColorStop(0, shade(body, 1.18)); grad.addColorStop(1, shade(body, 0.82));
  g.fillStyle = grad; rr(g, 62, 96, 136, 66, 20); g.fill(); // body shell
  g.fillStyle = trim; rr(g, 62, 138, 136, 12, 6); g.fill(); // trim stripe
  g.fillStyle = shade(body, 0.6); rr(g, 84, 78, 92, 34, 12); g.fill();    // seat back
  g.fillStyle = '#2b2a4a'; rr(g, 96, 84, 68, 26, 10); g.fill();
  // driver: suit, arms to the wheel, striped helmet
  g.fillStyle = shade(body, 0.9); rr(g, 104, 62, 52, 42, 14); g.fill();
  g.strokeStyle = shade(body, 0.8); g.lineWidth = 13; g.lineCap = 'round';
  g.beginPath(); g.moveTo(108, 74); g.lineTo(88, 96); g.stroke();
  g.beginPath(); g.moveTo(152, 74); g.lineTo(172, 96); g.stroke();
  g.strokeStyle = '#1d1b3a'; g.lineWidth = 7;
  g.beginPath(); g.ellipse(130, 98, 30, 13, 0, 0, 7); g.stroke();          // steering wheel
  const hg = g.createRadialGradient(116, 22, 6, 130, 40, 38);
  hg.addColorStop(0, shade(helmet, 1.25)); hg.addColorStop(1, shade(helmet, 0.8));
  g.fillStyle = hg; g.beginPath(); g.arc(130, 40, 35, 0, 7); g.fill();
  g.fillStyle = body; g.beginPath(); g.arc(130, 40, 35, Math.PI * 1.18, Math.PI * 1.82); g.lineTo(130, 40); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(114, 24, 11, 6, -0.6, 0, 7); g.fill();
  // spoiler on struts, number roundel, exhausts
  g.fillStyle = '#2b2a4a'; g.fillRect(84, 70, 8, 30); g.fillRect(168, 70, 8, 30);
  g.fillStyle = shade(body, 1.05); rr(g, 56, 54, 148, 19, 9); g.fill();
  g.fillStyle = trim; rr(g, 56, 54, 148, 7, 4); g.fill();
  g.fillStyle = '#fff6e8'; g.beginPath(); g.arc(130, 124, 21, 0, 7); g.fill();
  g.fillStyle = PAL.ink; g.font = 'bold 26px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(number), 130, 126);
  for (const x of [86, 160]) {
    g.fillStyle = '#8d93b8'; rr(g, x, 158, 16, 16, 5); g.fill();
    g.fillStyle = '#3a3d5c'; g.beginPath(); g.arc(x + 8, 166, 5, 0, 7); g.fill();
  }
  return c;
}

function paintPalm() {
  const [c, g] = canvas(220, 320);
  g.strokeStyle = '#8a5a3b'; g.lineWidth = 17; g.lineCap = 'round';
  g.beginPath(); g.moveTo(96, 318); g.quadraticCurveTo(104, 210, 138, 108); g.stroke();
  g.strokeStyle = '#a06a44'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(100, 310); g.quadraticCurveTo(108, 214, 140, 116); g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4, len = 92 + (i % 3) * 16;
    const x2 = 140 + Math.cos(a) * len, y2 = 104 + Math.sin(a) * len * 0.42 + 34;
    g.strokeStyle = i % 2 ? '#1f9d6c' : '#27b57e'; g.lineWidth = 11;
    g.beginPath(); g.moveTo(140, 104);
    g.quadraticCurveTo(140 + Math.cos(a) * len * 0.6, 104 + Math.sin(a) * len * 0.3 - 26, x2, y2); g.stroke();
  }
  g.fillStyle = '#6b4429';
  for (const [x, y] of [[128, 112], [146, 116], [137, 124]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  return c;
}

function paintLantern() {
  const [c, g] = canvas(90, 260);
  g.fillStyle = '#3a2c50'; g.fillRect(41, 66, 8, 194);
  g.fillRect(41, 60, 34, 7);
  const glow = g.createRadialGradient(72, 92, 4, 72, 92, 46);
  glow.addColorStop(0, 'rgba(255,214,130,0.95)'); glow.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(72, 92, 46, 0, 7); g.fill();
  g.fillStyle = '#ffb36b'; rr(g, 56, 70, 32, 44, 14); g.fill();
  g.fillStyle = '#ff8a5c'; rr(g, 56, 70, 32, 10, 5); g.fill(); rr(g, 56, 104, 32, 10, 5); g.fill();
  g.strokeStyle = 'rgba(160,60,40,0.55)'; g.lineWidth = 2;
  for (const x of [64, 72, 80]) { g.beginPath(); g.moveTo(x, 72); g.lineTo(x, 112); g.stroke(); }
  return c;
}

function paintCrowd() {
  const [c, g] = canvas(320, 130);
  const rng = makeRng(777);
  const cols = ['#ff6b4a', '#2ec4b6', '#ffb03a', '#ff4a8a', '#5a7bff', '#fff6e8', '#7ac74f'];
  g.fillStyle = '#4a3a6b'; rr(g, 0, 58, 320, 72, 8); g.fill();
  for (let row = 0; row < 3; row++) for (let i = 0; i < 16; i++) {
    const x = 12 + i * 19 + rng() * 6, y = 34 + row * 26 + rng() * 5;
    g.fillStyle = cols[(rng() * cols.length) | 0];
    rr(g, x - 7, y + 6, 14, 18, 6); g.fill();
    g.fillStyle = ['#f2c49b', '#c98a5e', '#8a5a3b', '#ffe0bd'][(rng() * 4) | 0];
    g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
    if (rng() < 0.4) { g.strokeStyle = g.fillStyle; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, y + 10); g.lineTo(x + (rng() < 0.5 ? -11 : 11), y - 6); g.stroke(); }
  }
  g.fillStyle = 'rgba(255,246,232,0.9)';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 40, 0); g.lineTo(i * 40 + 20, 0); g.lineTo(i * 40 + 10, 16); g.fill(); }
  return c;
}

function paintGrandstand() {
  const [c, g] = canvas(460, 300);
  g.fillStyle = '#5a4a7d'; rr(g, 10, 120, 440, 180, 10); g.fill();
  const rng = makeRng(99);
  const cols = ['#ff6b4a', '#2ec4b6', '#ffb03a', '#ff4a8a', '#5a7bff', '#fff6e8'];
  for (let row = 0; row < 6; row++) for (let i = 0; i < 34; i++) {
    const x = 26 + i * 12.4, y = 138 + row * 24;
    g.fillStyle = cols[(rng() * cols.length) | 0];
    g.beginPath(); g.arc(x, y, 5.4, 0, 7); g.fill();
    rr(g, x - 5, y + 4, 10, 12, 4); g.fill();
  }
  g.fillStyle = PAL.coral; rr(g, 0, 78, 460, 34, 14); g.fill();
  g.fillStyle = '#fff6e8'; g.font = 'bold 25px system-ui, sans-serif';
  g.textAlign = 'center'; g.fillText('LANTERN BAY', 230, 103);
  g.strokeStyle = '#3a2c50'; g.lineWidth = 10;
  g.beginPath(); g.moveTo(40, 112); g.lineTo(40, 140); g.moveTo(420, 112); g.lineTo(420, 140); g.stroke();
  return c;
}

function paintGantry() {
  const [c, g] = canvas(900, 340);
  for (const x of [30, 838]) {
    g.fillStyle = '#2b2a5e'; rr(g, x, 60, 32, 280, 10); g.fill();
    g.fillStyle = PAL.teal; rr(g, x, 60, 32, 26, 10); g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#fff6e8' : PAL.coral; g.fillRect(x + 3, 110 + i * 44, 26, 22); }
  }
  const grad = g.createLinearGradient(0, 0, 900, 0);
  grad.addColorStop(0, '#ff6b4a'); grad.addColorStop(0.5, '#e85d75'); grad.addColorStop(1, '#7a3d8f');
  g.fillStyle = grad; rr(g, 10, 8, 880, 86, 24); g.fill();
  g.fillStyle = '#fff6e8'; g.font = '900 54px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('🏮 LANTERN BAY GRAND PRIX 🏮', 450, 68);
  for (let i = 0; i < 22; i++) {  // chequered fringe
    g.fillStyle = i % 2 ? '#1d1b3a' : '#fff6e8';
    g.fillRect(30 + i * 39, 94, 39, 18);
    g.fillStyle = i % 2 ? '#fff6e8' : '#1d1b3a';
    g.fillRect(30 + i * 39, 112, 39, 18);
  }
  return c;
}

function paintLighthouse() {
  const [c, g] = canvas(200, 460);
  g.fillStyle = '#6b5a8a'; g.beginPath(); g.ellipse(100, 446, 92, 20, 0, 0, 7); g.fill();
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? '#fff6e8' : '#ff5a4a';
    const w = 76 - i * 6;
    g.beginPath(); g.moveTo(100 - w / 2, 440 - i * 58); g.lineTo(100 + w / 2, 440 - i * 58);
    g.lineTo(100 + (w - 6) / 2, 440 - (i + 1) * 58); g.lineTo(100 - (w - 6) / 2, 440 - (i + 1) * 58);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#2b2a5e'; rr(g, 72, 58, 56, 40, 8); g.fill();
  const glow = g.createRadialGradient(100, 78, 4, 100, 78, 60);
  glow.addColorStop(0, 'rgba(255,240,180,1)'); glow.addColorStop(1, 'rgba(255,200,100,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(100, 78, 60, 0, 7); g.fill();
  g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(100, 78, 15, 0, 7); g.fill();
  g.fillStyle = '#ff5a4a'; g.beginPath(); g.moveTo(62, 62); g.lineTo(138, 62); g.lineTo(100, 22); g.closePath(); g.fill();
  return c;
}

function paintBalloon() {
  const [c, g] = canvas(220, 300);
  const cols = ['#ff6b4a', '#ffb03a', '#fff6e8', '#2ec4b6'];
  for (let i = 0; i < 8; i++) {
    g.fillStyle = cols[i % 4];
    g.beginPath(); g.ellipse(110, 105, 92 * Math.abs(Math.cos((i / 8) * Math.PI)) + 8, 100, 0, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(40,30,70,0.5)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(66, 190); g.lineTo(92, 246); g.moveTo(154, 190); g.lineTo(128, 246); g.stroke();
  g.fillStyle = '#8a5a3b'; rr(g, 88, 244, 44, 34, 6); g.fill();
  return c;
}

function paintUmbrella() {
  const [c, g] = canvas(200, 170);
  g.strokeStyle = '#7a4a2e'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(100, 168); g.lineTo(112, 62); g.stroke();
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? '#fff6e8' : '#ff4a8a';
    g.beginPath(); g.moveTo(112, 34);
    g.arc(112, 78, 94, Math.PI + (i / 6) * Math.PI, Math.PI + ((i + 1) / 6) * Math.PI);
    g.closePath(); g.fill();
  }
  return c;
}

function paintSign() {
  const [c, g] = canvas(190, 200);
  g.fillStyle = '#3a2c50'; g.fillRect(88, 84, 12, 116);
  g.fillStyle = PAL.teal; rr(g, 6, 8, 178, 80, 16); g.fill();
  g.strokeStyle = '#fff6e8'; g.lineWidth = 5; rr(g, 12, 14, 166, 68, 12); g.stroke();
  g.fillStyle = '#fff6e8'; g.font = '900 40px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('BAY GP', 95, 62);
  return c;
}

function paintChevron() {
  const [c, g] = canvas(150, 120);
  g.fillStyle = '#2b2a5e'; g.fillRect(66, 62, 16, 58);
  g.fillStyle = '#ffb03a'; rr(g, 4, 6, 142, 62, 12); g.fill();
  g.strokeStyle = '#1d1b3a'; g.lineWidth = 13; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const x of [34, 74, 114]) {
    g.beginPath(); g.moveTo(x - 14, 18); g.lineTo(x + 12, 37); g.lineTo(x - 14, 56); g.stroke();
  }
  return c;
}

function paintStall() {
  const [c, g] = canvas(280, 220);
  g.fillStyle = '#7a4a2e'; rr(g, 26, 116, 228, 96, 8); g.fill();
  g.fillStyle = '#5c3620'; rr(g, 26, 116, 228, 20, 8); g.fill();
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#fff6e8' : '#2ec4b6';
    g.beginPath(); g.moveTo(10 + i * 33, 116); g.lineTo(26 + i * 33, 52);
    g.lineTo(59 + i * 33, 52); g.lineTo(43 + i * 33, 116); g.closePath(); g.fill();
  }
  const rng = makeRng(31);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = ['#ffb36b', '#ff8a5c', '#ffe9a8'][(rng() * 3) | 0];
    g.beginPath(); g.arc(48 + rng() * 186, 92 + rng() * 18, 8, 0, 7); g.fill();
  }
  return c;
}

export function buildSprites() {
  return {
    karts: RACERS.map((r, i) => paintKart(r, i + 1)),
    palm: paintPalm(), lantern: paintLantern(), crowd: paintCrowd(),
    grandstand: paintGrandstand(), gantry: paintGantry(),
    lighthouse: paintLighthouse(), balloon: paintBalloon(),
    umbrella: paintUmbrella(), sign: paintSign(), chevron: paintChevron(),
    stall: paintStall(),
  };
}
export const SPRITE_W = {  // world half-widths, in road-half-width units
  palm: 0.62, lantern: 0.3, crowd: 1.5, grandstand: 2.1, gantry: 2.35,
  lighthouse: 1.1, balloon: 1.3, umbrella: 0.85, sign: 0.72, chevron: 0.62, stall: 1.25,
};
