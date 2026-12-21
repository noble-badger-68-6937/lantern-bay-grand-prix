// HUD and screens: position and lap panels, standings, minimap, item slot,
// speedometer, countdown lights, title and results — all canvas-drawn.
import { LAPS, FIELD, ITEMS, PAL, clamp, fmtTime, ordinal } from './config.js';

function panel(g, x, y, w, h, r = 16) {
  g.fillStyle = 'rgba(29,27,58,0.68)';
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.strokeStyle = 'rgba(255,246,232,0.28)'; g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
}
function text(g, str, x, y, size, color = PAL.cream, align = 'left', weight = 800) {
  g.fillStyle = color;
  g.font = `${weight} ${size}px system-ui, sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

export function drawHud(g, w, h, race) {
  const p = race.player;
  if (race.phase === 'title') return drawTitle(g, w, h, race);
  // position + lap, top-left
  panel(g, 18, 16, 196, 92);
  text(g, ordinal(p.place), 36, 50, 46, p.place === 1 ? '#ffd23f' : PAL.cream);
  text(g, `/ ${FIELD}`, 118, 58, 22, 'rgba(255,246,232,0.75)');
  text(g, `LAP ${clamp(p.lap, 1, LAPS)}/${LAPS}`, 36, 90, 24, '#ffb36b');
  // standings under it (the results panel replaces it at the finish)
  if (race.phase !== 'finished') {
  panel(g, 18, 118, 196, 26 + FIELD * 23);
  text(g, 'STANDINGS', 34, 136, 13, 'rgba(255,246,232,0.65)');
  race.order.forEach((k, i) => {
    const y = 160 + i * 23;
    if (k.isPlayer) { g.fillStyle = 'rgba(255,107,74,0.35)'; g.beginPath(); g.roundRect(26, y - 10, 180, 20, 8); g.fill(); }
    g.fillStyle = k.racer.body; g.beginPath(); g.arc(42, y, 6, 0, 7); g.fill();
    text(g, `${i + 1}. ${k.racer.name}`, 56, y + 1, 15, k.isPlayer ? '#fff' : 'rgba(255,246,232,0.9)');
    if (k.finished) text(g, '🏁', 196, y + 1, 13, PAL.cream, 'right');
  });
  }
  // race clock + lap times, top-centre
  panel(g, w / 2 - 118, 16, 236, 64);
  text(g, `⏱ ${fmtTime(race.raceTime)}`, w / 2, 40, 27, PAL.cream, 'center');
  text(g, p.lastLap ? `last ${fmtTime(p.lastLap)} · best ${fmtTime(p.bestLap)}` : '3 laps · first across the line wins',
    w / 2, 66, 13.5, 'rgba(255,246,232,0.75)', 'center', 600);
  if (race.phase !== 'finished') {
    drawMinimap(g, w, race);
    drawItemSlot(g, h, race);
    drawSpeedo(g, w, h, race);
  }
  if (race.messageT > 0 && race.phase === 'racing') {
    g.save();
    g.globalAlpha = clamp(race.messageT, 0, 1);
    text(g, race.message, w / 2, h * 0.24, 40, '#fff6e8', 'center', 900);
    g.restore();
  }
  if (race.phase === 'countdown') drawCountdown(g, w, h, race);
  if (race.phase === 'paused') {
    g.fillStyle = 'rgba(20,16,50,0.55)'; g.fillRect(0, 0, w, h);
    text(g, '⏸ PAUSED', w / 2, h * 0.42, 54, PAL.cream, 'center', 900);
    text(g, 'P or Esc to resume · R to restart · M to mute', w / 2, h * 0.42 + 52, 20, 'rgba(255,246,232,0.85)', 'center', 600);
  }
  if (race.phase === 'finished') return drawResults(g, w, h, race);
  return [];
}

function drawMinimap(g, w, race) {
  const mw = 178, mh = 150, x = w - mw - 18, y = 16;
  panel(g, x, y, mw, mh);
  text(g, 'CIRCUIT', x + 14, y + 18, 12, 'rgba(255,246,232,0.65)');
  const pts = race.track.minimap, N = race.track.segments.length;
  const px = (pt) => x + 18 + pt.x * (mw - 36);
  const py = (pt) => y + 30 + pt.y * (mh - 46);
  g.strokeStyle = 'rgba(255,246,232,0.85)'; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath();
  pts.forEach((pt, i) => (i === 0 ? g.moveTo(px(pt), py(pt)) : g.lineTo(px(pt), py(pt))));
  g.closePath(); g.stroke();
  g.fillStyle = '#fff';
  g.fillRect(px(pts[0]) - 4, py(pts[0]) - 4, 8, 8);
  for (const k of race.karts) {
    if (k.isPlayer) continue;
    const pt = pts[Math.floor(k.z / 200) % N];
    g.fillStyle = k.racer.body;
    g.beginPath(); g.arc(px(pt), py(pt), 4.5, 0, 7); g.fill();
  }
  const pp = pts[Math.floor(race.player.z / 200) % N];
  g.fillStyle = '#fff'; g.beginPath(); g.arc(px(pp), py(pp), 7, 0, 7); g.fill();
  g.fillStyle = PAL.coral; g.beginPath(); g.arc(px(pp), py(pp), 5, 0, 7); g.fill();
}

function drawItemSlot(g, h, race) {
  const p = race.player, x = 18, y = h - 128, s = 110;
  panel(g, x, y, s, s, 20);
  text(g, 'ITEM', x + s / 2, y + 18, 13, 'rgba(255,246,232,0.65)', 'center');
  if (p.item) {
    const item = ITEMS[p.item];
    const pulse = 1 + Math.sin(race.time * 6) * 0.06;
    g.save(); g.translate(x + s / 2, y + 58); g.scale(pulse, pulse);
    g.fillStyle = item.color; g.globalAlpha = 0.28;
    g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); g.globalAlpha = 1;
    text(g, item.icon, 0, 2, 44, PAL.cream, 'center');
    g.restore();
    text(g, item.name, x + s / 2, y + 96, 13.5, PAL.cream, 'center', 700);
  } else if (p.shield > 0) {
    text(g, '🫧', x + s / 2, y + 56, 40, PAL.cream, 'center');
    text(g, 'shield up!', x + s / 2, y + 94, 13.5, '#8fe3ff', 'center', 700);
  } else {
    text(g, '★', x + s / 2, y + 56, 34, 'rgba(255,246,232,0.35)', 'center');
    text(g, 'grab a lantern', x + s / 2, y + 94, 12.5, 'rgba(255,246,232,0.6)', 'center', 600);
  }
  if (p.driftCharge > 0.1) {  // drift charge bar
    panel(g, x, y - 34, s, 24, 12);
    g.fillStyle = p.driftCharge > 1.1 ? '#ff5a3c' : '#ffb03a';
    g.beginPath(); g.roundRect(x + 5, y - 29, (s - 10) * clamp(p.driftCharge / 1.6, 0, 1), 14, 7); g.fill();
    text(g, 'DRIFT', x + s / 2, y - 21, 11, '#1d1b3a', 'center', 900);
  }
}

function drawSpeedo(g, w, h, race) {
  const p = race.player;
  const cx = w - 104, cy = h - 92, r = 76;
  panel(g, cx - r - 14, cy - r - 14, (r + 14) * 2, (r + 14) * 2, 24);
  const frac = clamp(p.speed / (12400 * 1.32), 0, 1);
  g.lineWidth = 13; g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,246,232,0.18)';
  g.beginPath(); g.arc(cx, cy, r - 12, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
  g.strokeStyle = p.boost > 0 ? '#ff5a3c' : PAL.teal;
  g.beginPath(); g.arc(cx, cy, r - 12, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * frac)); g.stroke();
  text(g, String(Math.round(p.speed * 186 / 12400)), cx, cy - 6, 44, PAL.cream, 'center', 900);
  text(g, 'km/h', cx, cy + 26, 15, 'rgba(255,246,232,0.7)', 'center', 700);
  if (p.boost > 0) text(g, '🔥 BOOST', cx, cy + 50, 15, '#ffb36b', 'center', 900);
}

function drawCountdown(g, w, h, race) {
  const t = race.countdown;
  const lit = t > 2.4 ? 1 : t > 1.2 ? 2 : 3;
  panel(g, w / 2 - 150, h * 0.16, 300, 118, 24);
  for (let i = 0; i < 3; i++) {
    const x = w / 2 - 84 + i * 84, y = h * 0.16 + 44;
    g.fillStyle = i < lit ? '#ff3b30' : 'rgba(255,246,232,0.2)';
    if (i < lit) { g.shadowColor = '#ff3b30'; g.shadowBlur = 26; }
    g.beginPath(); g.arc(x, y, 27, 0, 7); g.fill();
    g.shadowBlur = 0;
  }
  text(g, 'ON THE GRID — get ready…', w / 2, h * 0.16 + 94, 17, PAL.cream, 'center', 700);
  panel(g, w / 2 - 168, h * 0.16 + 126, 336, 34, 17);
  text(g, 'Hold ↑ to rev · release on GO!', w / 2, h * 0.16 + 144, 16, PAL.cream, 'center', 600);
}

function button(g, x, y, w, h, label, fill = PAL.coral) {
  g.fillStyle = fill;
  g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
  g.strokeStyle = 'rgba(255,246,232,0.85)'; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.stroke();
  text(g, label, x + w / 2, y + h / 2 + 1, 24, '#fff', 'center', 900);
  return { x, y, w, h, action: label };
}

function drawTitle(g, w, h, race) {
  const grad = g.createLinearGradient(0, 0, w * 0.72, 0);
  grad.addColorStop(0, 'rgba(24,18,58,0.88)');
  grad.addColorStop(0.62, 'rgba(24,18,58,0.55)');
  grad.addColorStop(1, 'rgba(24,18,58,0)');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  text(g, '🏮 LANTERN BAY', 54, 96, 64, '#fff6e8', 'left', 900);
  text(g, 'GRAND PRIX', 54, 158, 64, '#ffb36b', 'left', 900);
  text(g, 'Eight karts. Three laps round the lagoon at sunset.', 56, 204, 21, 'rgba(255,246,232,0.92)', 'left', 600);
  text(g, 'Grab the floating lanterns for turbos, shields,', 56, 232, 19, 'rgba(255,246,232,0.8)', 'left', 600);
  text(g, 'ink slicks and homing rockets — and cross first.', 56, 258, 19, 'rgba(255,246,232,0.8)', 'left', 600);
  const rows = [
    ['↑ ↓ ← → / WASD', 'drive & steer'], ['SHIFT', 'drift (release for boost)'],
    ['SPACE / click', 'use item'], ['Mouse', 'steer · hold to accelerate'],
    ['P pause · R restart · M mute', ''],
  ];
  rows.forEach(([k, v], i) => {
    const y = 306 + i * 34;
    panel(g, 54, y - 15, 252, 30, 9);
    text(g, k, 68, y + 1, 15.5, '#ffe9a8');
    text(g, v, 322, y + 1, 16, 'rgba(255,246,232,0.9)', 'left', 600);
  });
  const btn = button(g, 54, h - 118, 300, 64, '🏁 START RACE');
  text(g, 'or press Enter', 372, h - 86, 17, 'rgba(255,246,232,0.8)', 'left', 600);
  void race;
  return [{ ...btn, action: 'start' }];
}

function drawResults(g, w, h, race) {
  const p = race.player;
  const pw = 460, ph = 504, x = w - pw - 44, y = (h - ph) / 2;
  panel(g, x, y, pw, ph, 26);
  const won = p.place === 1;
  text(g, won ? '🏆 YOU WIN!' : `🏁 ${ordinal(p.place)} PLACE`, x + pw / 2, y + 52, 44,
    won ? '#ffd23f' : PAL.cream, 'center', 900);
  text(g, won ? 'Champion of the Lantern Bay Grand Prix' : 'The lagoon keeps its secrets… this time',
    x + pw / 2, y + 90, 16, 'rgba(255,246,232,0.8)', 'center', 600);
  race.order.forEach((k, i) => {
    const ry = y + 126 + i * 34;
    if (k.isPlayer) { g.fillStyle = 'rgba(255,107,74,0.4)'; g.beginPath(); g.roundRect(x + 18, ry - 16, pw - 36, 32, 10); g.fill(); }
    text(g, `${i + 1}`, x + 44, ry, 20, i === 0 ? '#ffd23f' : PAL.cream, 'center', 900);
    g.fillStyle = k.racer.body; g.beginPath(); g.arc(x + 76, ry, 9, 0, 7); g.fill();
    text(g, k.racer.name, x + 96, ry, 19, PAL.cream);
    const when = k.finished ? fmtTime(k.finishTime)
      : `+${Math.max(0, (p.progress - k.progress) / 12400).toFixed(1)}s`;
    text(g, when, x + pw - 34, ry, 17, 'rgba(255,246,232,0.85)', 'right', 700);
  });
  text(g, `Your best lap ${fmtTime(p.bestLap)} · total ${fmtTime(p.finishTime)}`,
    x + pw / 2, y + ph - 92, 16, '#ffb36b', 'center', 700);
  const btn = button(g, x + pw / 2 - 150, y + ph - 74, 300, 56, '↻ RACE AGAIN');
  return [{ ...btn, action: 'start' }];
}
