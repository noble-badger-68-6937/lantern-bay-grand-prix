// All art is painted once onto offscreen canvases — no image assets at all.
import { RACERS, makeRng } from './config.js';

// Full sprite widths in road-half-width units.
export const SPRITE_W = {
  palm: 0.62, lantern: 0.3, crowd: 1.5, grandstand: 2.1, gantry: 2.35,
  lighthouse: 1.1, balloon: 1.3, umbrella: 0.85, sign: 0.72, chevron: 0.62, stall: 1.25,
};

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

// Rear view of one kart, 260x200: fat tyres, shell, driver, helmet, spoiler.
function paintKart(racer, number) {
  const [c, x] = canvas(260, 200);
  ellipse(x, 130, 188, 112, 13, 'rgba(20,16,48,0.35)');
  // Tyres: big rears, smaller fronts peeking out, trim hubs.
  for (const [tx, ty, tw, th] of [[18, 118, 52, 72], [190, 118, 52, 72], [34, 96, 34, 48], [192, 96, 34, 48]]) {
    rr(x, tx, ty, tw, th, 14); x.fillStyle = '#22223a'; x.fill();
    rr(x, tx + 6, ty + 6, tw - 12, th - 12, 10); x.fillStyle = '#343452'; x.fill();
    ellipse(x, tx + tw / 2, ty + th / 2, tw * 0.22, th * 0.22, racer.trim);
    ellipse(x, tx + tw / 2, ty + th / 2, tw * 0.1, th * 0.1, '#1d1b3a');
  }
  // Chassis and gradient body shell.
  rr(x, 52, 128, 156, 44, 16); x.fillStyle = shade(racer.body, 0.62); x.fill();
  const grad = x.createLinearGradient(0, 84, 0, 176);
  grad.addColorStop(0, shade(racer.body, 1.22));
  grad.addColorStop(0.55, racer.body);
  grad.addColorStop(1, shade(racer.body, 0.72));
  rr(x, 58, 92, 144, 82, 26); x.fillStyle = grad; x.fill();
  x.strokeStyle = 'rgba(29,27,58,0.45)'; x.lineWidth = 3; x.stroke();
  // Trim stripe and side pods.
  rr(x, 58, 146, 144, 14, 7); x.fillStyle = racer.trim; x.fill();
  rr(x, 44, 118, 34, 34, 10); x.fillStyle = shade(racer.body, 0.85); x.fill();
  rr(x, 182, 118, 34, 34, 10); x.fill();
  // Seat, driver torso, arms and wheel.
  rr(x, 94, 66, 72, 52, 16); x.fillStyle = '#2b2a4a'; x.fill();
  rr(x, 102, 78, 56, 46, 14); x.fillStyle = shade(racer.trim, 0.92); x.fill();
  x.strokeStyle = shade(racer.trim, 0.8); x.lineWidth = 13; x.lineCap = 'round';
  x.beginPath(); x.moveTo(106, 92); x.lineTo(122, 112); x.stroke();
  x.beginPath(); x.moveTo(154, 92); x.lineTo(138, 112); x.stroke();
  x.strokeStyle = '#1d1b3a'; x.lineWidth = 7;
  x.beginPath(); x.ellipse(130, 114, 24, 13, 0, 0, Math.PI * 2); x.stroke();
  // Big striped helmet.
  const hg = x.createRadialGradient(116, 26, 6, 130, 40, 38);
  hg.addColorStop(0, shade(racer.helmet, 1.25));
  hg.addColorStop(1, shade(racer.helmet, 0.78));
  ellipse(x, 130, 40, 35, 35, hg);
  x.save();
  x.beginPath(); x.ellipse(130, 40, 35, 35, 0, 0, Math.PI * 2); x.clip();
  x.fillStyle = racer.body;
  x.fillRect(122, 2, 16, 76);
  x.fillStyle = 'rgba(255,255,255,0.5)';
  x.fillRect(104, 8, 9, 44);
  x.restore();
  x.strokeStyle = 'rgba(29,27,58,0.4)'; x.lineWidth = 3;
  x.beginPath(); x.ellipse(130, 40, 35, 35, 0, 0, Math.PI * 2); x.stroke();
  // Spoiler on struts, above the shell.
  x.fillStyle = '#2b2a4a';
  x.fillRect(84, 66, 9, 34); x.fillRect(167, 66, 9, 34);
  const sg = x.createLinearGradient(0, 50, 0, 76);
  sg.addColorStop(0, shade(racer.body, 1.18)); sg.addColorStop(1, shade(racer.body, 0.7));
  rr(x, 56, 54, 148, 19, 8); x.fillStyle = sg; x.fill();
  rr(x, 56, 54, 148, 6, 3); x.fillStyle = racer.trim; x.fill();
  // Number roundel and twin exhausts.
  ellipse(x, 130, 132, 19, 19, '#fff6e8');
  x.fillStyle = '#1d1b3a';
  x.font = 'bold 24px system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(number), 130, 133);
  for (const ex of [88, 158]) {
    rr(x, ex, 168, 15, 14, 4); x.fillStyle = '#8d99ae'; x.fill();
    ellipse(x, ex + 7.5, 178, 5, 4, '#1d1b3a');
  }
  return c;
}

function paintPalm() {
  const [c, x] = canvas(220, 320);
  x.strokeStyle = '#8a5a33'; x.lineCap = 'round';
  x.lineWidth = 17;
  x.beginPath(); x.moveTo(104, 318); x.quadraticCurveTo(96, 210, 122, 108); x.stroke();
  x.lineWidth = 5; x.strokeStyle = 'rgba(90,55,25,0.65)';
  for (let i = 0; i < 6; i++) {
    x.beginPath(); x.moveTo(98 + i * 3, 292 - i * 32); x.lineTo(116 + i * 3, 284 - i * 32); x.stroke();
  }
  const rng = makeRng(77);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.05 + i * 0.115);
    const len = 86 + rng() * 26;
    x.strokeStyle = i % 2 ? '#2e9e63' : '#37b878';
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(122, 104);
    x.quadraticCurveTo(122 + Math.cos(a) * len * 0.7, 104 - Math.sin(a) * len * 0.72,
      122 + Math.cos(a) * len, 104 - Math.sin(a) * len * 0.34 + 34);
    x.stroke();
  }
  ellipse(x, 112, 112, 11, 11, '#6f4518');
  ellipse(x, 134, 114, 10, 10, '#7d501e');
  return c;
}

function paintLantern() {
  const [c, x] = canvas(90, 260);
  x.fillStyle = '#4a3226'; x.fillRect(42, 92, 7, 168);
  x.fillRect(14, 84, 62, 7);
  const glow = x.createRadialGradient(45, 52, 4, 45, 52, 46);
  glow.addColorStop(0, 'rgba(255,214,120,0.95)');
  glow.addColorStop(0.45, 'rgba(255,150,80,0.45)');
  glow.addColorStop(1, 'rgba(255,120,70,0)');
  x.fillStyle = glow; x.fillRect(0, 0, 90, 104);
  const body = x.createLinearGradient(0, 18, 0, 88);
  body.addColorStop(0, '#ffd98a'); body.addColorStop(0.5, '#ff9e57'); body.addColorStop(1, '#f27059');
  ellipse(x, 45, 53, 27, 34, body);
  x.strokeStyle = 'rgba(160,60,40,0.55)'; x.lineWidth = 2;
  for (const dx of [-17, -8, 0, 8, 17]) {
    x.beginPath(); x.ellipse(45 + dx * 0.35, 53, Math.max(4, 27 - Math.abs(dx)), 34, 0, 0, Math.PI * 2); x.stroke();
  }
  x.fillStyle = '#7f4f24'; x.fillRect(33, 14, 24, 7); x.fillRect(33, 85, 24, 7);
  x.strokeStyle = '#d90429'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(45, 92); x.lineTo(45, 112); x.stroke();
  return c;
}

function paintCrowd() {
  const [c, x] = canvas(320, 130);
  const rng = makeRng(1234);
  const shirts = ['#ff6b4a', '#ffd23f', '#12b5a5', '#ef476f', '#4361ee', '#fff6e8', '#8338ec'];
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
  x.fillStyle = 'rgba(29,27,58,0.35)'; x.fillRect(0, 104, 320, 26);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 13; i++) {
      const px = 14 + i * 24 + (row % 2) * 10 + rng() * 5;
      const py = 34 + row * 30 + rng() * 4;
      rr(x, px - 9, py + 8, 18, 24, 6);
      x.fillStyle = shirts[Math.floor(rng() * shirts.length)]; x.fill();
      ellipse(x, px, py, 8, 9, skins[Math.floor(rng() * skins.length)]);
      x.fillStyle = rng() < 0.5 ? '#2b2a4a' : '#6f4518';
      x.beginPath(); x.ellipse(px, py - 4, 8, 5, 0, Math.PI, Math.PI * 2); x.fill();
      if (rng() < 0.4) { // raised arm
        x.strokeStyle = skins[Math.floor(rng() * skins.length)]; x.lineWidth = 5; x.lineCap = 'round';
        x.beginPath(); x.moveTo(px + 8, py + 12); x.lineTo(px + 16, py - 6); x.stroke();
      }
    }
  }
  // Bunting across the front.
  x.strokeStyle = '#fff6e8'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(0, 8); x.quadraticCurveTo(160, 34, 320, 8); x.stroke();
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    const px = t * 320, py = 8 + 26 * 2 * t * (1 - t);
    x.fillStyle = shirts[i % shirts.length];
    x.beginPath(); x.moveTo(px - 8, py); x.lineTo(px + 8, py); x.lineTo(px, py + 15); x.closePath(); x.fill();
  }
  return c;
}

function paintGrandstand() {
  const [c, x] = canvas(460, 300);
  x.fillStyle = '#5a4a7a'; x.fillRect(30, 120, 400, 180);
  const rng = makeRng(555);
  const shirts = ['#ff6b4a', '#ffd23f', '#12b5a5', '#ef476f', '#4361ee', '#fff6e8'];
  for (let row = 0; row < 6; row++) {
    x.fillStyle = row % 2 ? '#6b5a8f' : '#7a68a3';
    x.fillRect(30, 126 + row * 28, 400, 26);
    for (let i = 0; i < 34; i++) {
      const px = 42 + i * 11.5 + rng() * 4, py = 136 + row * 28;
      ellipse(x, px, py, 4.5, 5, shirts[Math.floor(rng() * shirts.length)]);
    }
  }
  // Roof and banner.
  x.fillStyle = '#e85d75';
  x.beginPath(); x.moveTo(8, 118); x.lineTo(452, 118); x.lineTo(408, 62); x.lineTo(52, 62); x.closePath(); x.fill();
  x.fillStyle = '#c94a63'; x.fillRect(8, 110, 444, 10);
  x.fillStyle = '#3a3566'; x.fillRect(52, 62, 8, 58); x.fillRect(400, 62, 8, 58);
  const grad = x.createLinearGradient(0, 14, 0, 58);
  grad.addColorStop(0, '#7a3d8f'); grad.addColorStop(1, '#2b2a6b');
  rr(x, 70, 12, 320, 46, 10); x.fillStyle = grad; x.fill();
  x.fillStyle = '#fff6e8';
  x.font = 'bold 32px system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('🏮 LANTERN BAY', 230, 36);
  return c;
}

function paintGantry() {
  const [c, x] = canvas(900, 340);
  for (const px of [36, 828]) {
    const g = x.createLinearGradient(px, 0, px + 36, 0);
    g.addColorStop(0, '#3a3566'); g.addColorStop(0.5, '#6b5a8f'); g.addColorStop(1, '#3a3566');
    x.fillStyle = g; x.fillRect(px, 60, 36, 280);
    ellipse(x, px + 18, 52, 20, 20, '#ffd98a');
  }
  const grad = x.createLinearGradient(0, 30, 0, 150);
  grad.addColorStop(0, '#7a3d8f'); grad.addColorStop(0.6, '#e85d75'); grad.addColorStop(1, '#f27059');
  rr(x, 20, 34, 860, 118, 18); x.fillStyle = grad; x.fill();
  x.strokeStyle = '#fff6e8'; x.lineWidth = 5; x.stroke();
  x.fillStyle = '#fff6e8';
  x.font = 'bold 50px system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = 'rgba(29,27,58,0.6)'; x.shadowBlur = 6; x.shadowOffsetY = 3;
  x.fillText('🏮 LANTERN BAY GRAND PRIX 🏮', 450, 94);
  x.shadowBlur = 0; x.shadowOffsetY = 0;
  // Chequered fringe under the banner.
  for (let i = 0; i < 43; i++) {
    for (let j = 0; j < 2; j++) {
      x.fillStyle = (i + j) % 2 ? '#1d1b3a' : '#fff6e8';
      x.fillRect(24 + i * 20, 152 + j * 18, 20, 18);
    }
  }
  return c;
}

function paintLighthouse() {
  const [c, x] = canvas(200, 460);
  ellipse(x, 100, 448, 86, 13, 'rgba(20,16,48,0.3)');
  for (let i = 0; i < 6; i++) {
    const wTop = 52 - i * 3, wBot = 55 - i * 3, yTop = 120 + i * 54;
    x.fillStyle = i % 2 ? '#fff6e8' : '#e63946';
    x.beginPath();
    x.moveTo(100 - wTop / 2, yTop); x.lineTo(100 + wTop / 2, yTop);
    x.lineTo(100 + wBot / 2, yTop + 54); x.lineTo(100 - wBot / 2, yTop + 54);
    x.closePath(); x.fill();
  }
  x.fillStyle = '#2b2a4a'; x.fillRect(58, 104, 84, 14);
  const glow = x.createRadialGradient(100, 76, 4, 100, 76, 74);
  glow.addColorStop(0, 'rgba(255,230,150,0.95)');
  glow.addColorStop(1, 'rgba(255,180,90,0)');
  x.fillStyle = glow; x.fillRect(10, 0, 180, 160);
  rr(x, 76, 52, 48, 52, 8); x.fillStyle = '#ffe8a3'; x.fill();
  x.strokeStyle = '#2b2a4a'; x.lineWidth = 5; x.stroke();
  x.beginPath(); x.moveTo(100, 52); x.lineTo(100, 104); x.stroke();
  x.fillStyle = '#e63946';
  x.beginPath(); x.moveTo(66, 54); x.lineTo(134, 54); x.lineTo(100, 14); x.closePath(); x.fill();
  rr(x, 88, 392, 24, 52, 10); x.fillStyle = '#2b2a4a'; x.fill();
  return c;
}

function paintBalloon() {
  const [c, x] = canvas(220, 300);
  const stripes = ['#e85d75', '#ffb36b', '#7a3d8f', '#ffd23f', '#12b5a5'];
  x.save();
  x.beginPath(); x.ellipse(110, 104, 86, 100, 0, 0, Math.PI * 2); x.clip();
  for (let i = 0; i < 9; i++) {
    x.fillStyle = stripes[i % stripes.length];
    x.fillRect(24 + i * 20, 0, 20, 210);
  }
  const shadeG = x.createLinearGradient(24, 0, 196, 0);
  shadeG.addColorStop(0, 'rgba(29,27,58,0.35)');
  shadeG.addColorStop(0.4, 'rgba(255,255,255,0.18)');
  shadeG.addColorStop(1, 'rgba(29,27,58,0.4)');
  x.fillStyle = shadeG; x.fillRect(24, 0, 172, 210);
  x.restore();
  x.strokeStyle = 'rgba(29,27,58,0.5)'; x.lineWidth = 3;
  x.beginPath(); x.ellipse(110, 104, 86, 100, 0, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = '#5a4632'; x.lineWidth = 3;
  for (const dx of [-42, -14, 14, 42]) {
    x.beginPath(); x.moveTo(110 + dx, 192); x.lineTo(110 + dx * 0.45, 242); x.stroke();
  }
  rr(x, 84, 242, 52, 38, 6); x.fillStyle = '#8a5a33'; x.fill();
  x.fillStyle = '#6f4518'; x.fillRect(84, 254, 52, 5); x.fillRect(84, 266, 52, 5);
  return c;
}

function paintUmbrella() {
  const [c, x] = canvas(200, 190);
  x.strokeStyle = '#8a5a33'; x.lineWidth = 6; x.lineCap = 'round';
  x.beginPath(); x.moveTo(100, 84); x.lineTo(112, 186); x.stroke();
  for (let i = 0; i < 6; i++) {
    x.fillStyle = i % 2 ? '#fff6e8' : '#ef476f';
    x.beginPath();
    x.moveTo(100, 22);
    x.arc(100, 84, 92, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
    x.closePath(); x.fill();
  }
  ellipse(x, 100, 20, 7, 7, '#ffd23f');
  return c;
}

function paintSign() {
  const [c, x] = canvas(220, 200);
  x.fillStyle = '#4a3226'; x.fillRect(66, 108, 10, 92); x.fillRect(144, 108, 10, 92);
  const grad = x.createLinearGradient(0, 16, 0, 112);
  grad.addColorStop(0, '#2b2a6b'); grad.addColorStop(1, '#7a3d8f');
  rr(x, 12, 14, 196, 98, 14); x.fillStyle = grad; x.fill();
  x.strokeStyle = '#ffd98a'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#fff6e8'; x.textAlign = 'center';
  x.font = 'bold 44px system-ui, sans-serif';
  x.fillText('BAY GP', 110, 66);
  x.font = '24px system-ui, sans-serif';
  x.fillText('🏮 🏮 🏮', 110, 98);
  return c;
}

function paintChevron() {
  const [c, x] = canvas(180, 150);
  x.fillStyle = '#4a3226'; x.fillRect(84, 92, 12, 58);
  rr(x, 10, 12, 160, 84, 12); x.fillStyle = '#1d1b3a'; x.fill();
  x.strokeStyle = '#ffd23f'; x.lineWidth = 5; x.stroke();
  x.strokeStyle = '#ffd23f'; x.lineWidth = 17; x.lineCap = 'round'; x.lineJoin = 'round';
  for (const dx of [-38, 8]) {
    x.beginPath();
    x.moveTo(90 + dx - 20, 30); x.lineTo(90 + dx + 16, 54); x.lineTo(90 + dx - 20, 78);
    x.stroke();
  }
  return c;
}

function paintStall() {
  const [c, x] = canvas(300, 220);
  x.fillStyle = '#6f4518'; x.fillRect(34, 118, 232, 88);
  x.fillStyle = '#8a5a33'; x.fillRect(34, 118, 232, 16);
  const rng = makeRng(909);
  const goods = ['#ff6b4a', '#ffd23f', '#43aa3f', '#ef476f', '#f4a261'];
  for (let i = 0; i < 16; i++) {
    ellipse(x, 56 + (i % 8) * 27, 104 - Math.floor(i / 8) * 20, 12, 11,
      goods[Math.floor(rng() * goods.length)]);
  }
  for (let i = 0; i < 7; i++) {
    x.fillStyle = i % 2 ? '#fff6e8' : '#12b5a5';
    x.beginPath();
    x.moveTo(16 + i * 39, 78); x.lineTo(55 + i * 39, 78);
    x.lineTo(42 + i * 39, 34); x.lineTo(30 + i * 39, 34);
    x.closePath(); x.fill();
  }
  x.fillStyle = '#4a3226'; x.fillRect(40, 74, 8, 132); x.fillRect(252, 74, 8, 132);
  for (const lx of [70, 150, 230]) ellipse(x, lx, 94, 11, 14, '#ffb36b');
  return c;
}

export function makeSprites() {
  return {
    karts: RACERS.map((r, i) => paintKart(r, i + 1)),
    palm: paintPalm(),
    lantern: paintLantern(),
    crowd: paintCrowd(),
    grandstand: paintGrandstand(),
    gantry: paintGantry(),
    lighthouse: paintLighthouse(),
    balloon: paintBalloon(),
    umbrella: paintUmbrella(),
    sign: paintSign(),
    chevron: paintChevron(),
    stall: paintStall(),
  };
}
