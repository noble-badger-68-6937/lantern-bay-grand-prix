// HUD and screens: standings, minimap, item slot, speedometer, title, results.
import { LAPS, ITEMS, MAX_SPEED, clamp, fmtTime, ordinal } from './config.js';

const PANEL = 'rgba(29,27,58,0.8)';
const CREAM = '#fff6e8';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,232,0.22)';
  ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, colour = CREAM, align = 'left', weight = 'bold') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, w, h, race, time) {
  const buttons = [];
  if (race.phase === 'title') return drawTitle(ctx, w, h, race, time);
  const k = race.player;
  const finished = race.phase === 'finished';

  // Top-left: place and lap.
  panel(ctx, 18, 16, 168, 92);
  text(ctx, ordinal(k.place), 36, 52, 52, k.place === 1 ? '#ffd23f' : CREAM);
  text(ctx, `of ${race.karts.length}`, 118, 66, 19, 'rgba(255,246,232,0.75)');
  text(ctx, `LAP ${clamp(k.lap, 1, LAPS)}/${LAPS}`, 36, 92, 21, '#ffb36b');

  // Standings tower under it.
  if (!finished) {
    panel(ctx, 18, 118, 168, 8 * 27 + 14);
    (race.order || race.karts).forEach((o, i) => {
      const y = 140 + i * 27;
      if (o.isPlayer) {
        ctx.fillStyle = 'rgba(255,107,74,0.5)';
        ctx.beginPath(); ctx.roundRect(26, y - 12, 152, 24, 8); ctx.fill();
      }
      ctx.fillStyle = o.body;
      ctx.beginPath(); ctx.arc(44, y, 8, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${i + 1}`, 62, y, 17, 'rgba(255,246,232,0.8)');
      text(ctx, o.name, 82, y, 18);
      if (o.finished) text(ctx, '🏁', 164, y, 16, CREAM, 'right');
    });
  }

  // Top-centre clock and lap times.
  panel(ctx, w / 2 - 128, 16, 256, 66);
  text(ctx, fmtTime(race.raceTime), w / 2, 42, 34, CREAM, 'center');
  const lapInfo = `last ${fmtTime(k.lastLap)}   best ${fmtTime(k.bestLap)}`;
  text(ctx, lapInfo, w / 2, 68, 15, 'rgba(255,246,232,0.8)', 'center', 'normal');

  if (!finished) {
    drawMinimap(ctx, w, race);
    drawItemSlot(ctx, h, race);
    drawSpeedo(ctx, w, h, race);
  }

  // Centre message.
  if (race.messageT > 0 && race.message) {
    ctx.font = 'bold 34px system-ui, sans-serif';
    const tw = ctx.measureText(race.message).width;
    panel(ctx, w / 2 - tw / 2 - 22, h * 0.19, tw + 44, 54, 27);
    text(ctx, race.message, w / 2, h * 0.19 + 28, 34, '#ffd98a', 'center');
  }

  if (race.phase === 'countdown') drawCountdown(ctx, w, h, race, time);
  if (race.phase === 'paused') drawPaused(ctx, w, h);
  if (finished) buttons.push(...drawResults(ctx, w, h, race));
  return buttons;
}

function drawMinimap(ctx, w, race) {
  const mw = 178, mh = 150, x = w - mw - 18, y = 16;
  panel(ctx, x, y, mw, mh);
  text(ctx, 'CIRCUIT', x + 14, y + 18, 13, 'rgba(255,246,232,0.75)');
  const px = (p) => x + 12 + p[0] * (mw - 24);
  const py = (p) => y + 30 + p[1] * (mh - 42);
  ctx.strokeStyle = 'rgba(255,246,232,0.85)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  race.minimap.forEach((p, i) => {
    if (i % 8 !== 0) return;
    if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p));
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a4e69';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Start tick.
  const start = race.minimap[0];
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(px(start) - 5, py(start) - 2, 10, 4);
  for (const o of race.karts) {
    const frac = ((o.z / race.trackLength) % 1 + 1) % 1;
    const p = race.minimap[Math.floor(frac * race.minimap.length) % race.minimap.length];
    ctx.fillStyle = o.isPlayer ? '#ff6b4a' : o.body;
    ctx.beginPath(); ctx.arc(px(p), py(p), o.isPlayer ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    if (o.isPlayer) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
}

function drawItemSlot(ctx, h, race) {
  const k = race.player;
  const x = 18, y = h - 128;
  // Drift charge bar above the slot.
  panel(ctx, x, y - 34, 110, 24, 12);
  const charge = clamp(k.driftCharge / 1.6, 0, 1);
  if (charge > 0) {
    ctx.fillStyle = k.driftCharge > 1.1 ? '#ff4757' : k.driftCharge > 0.45 ? '#ffb36b' : '#7bed9f';
    ctx.beginPath(); ctx.roundRect(x + 4, y - 30, 102 * charge, 16, 8); ctx.fill();
  }
  text(ctx, 'DRIFT', x + 55, y - 21, 12, charge > 0 ? '#1d1b3a' : 'rgba(255,246,232,0.7)', 'center');
  panel(ctx, x, y, 110, 110, 18);
  if (k.item) {
    const item = ITEMS[k.item];
    text(ctx, item.icon, x + 55, y + 42, 52, CREAM, 'center');
    text(ctx, item.name, x + 55, y + 84, 15, '#ffd98a', 'center');
    text(ctx, 'SPACE', x + 55, y + 100, 11, 'rgba(255,246,232,0.65)', 'center');
  } else {
    text(ctx, '🏮', x + 55, y + 42, 40, 'rgba(255,246,232,0.4)', 'center');
    text(ctx, 'no item', x + 55, y + 84, 15, 'rgba(255,246,232,0.55)', 'center');
    text(ctx, 'grab an orb ★', x + 55, y + 100, 11, 'rgba(255,246,232,0.5)', 'center');
  }
  if (k.shield > 0) text(ctx, `🫧 ${k.shield.toFixed(0)}s`, x + 55, y - 48, 15, '#aee9ff', 'center');
}

function drawSpeedo(ctx, w, h, race) {
  const k = race.player;
  const cx = w - 104, cy = h - 92, r = 72;
  panel(ctx, cx - 88, cy - 82, 176, 164, 20);
  const frac = clamp(k.speed / (MAX_SPEED * 1.32), 0, 1);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,246,232,0.22)';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(cx, cy + 8, r - 16, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  ctx.strokeStyle = k.boost > 0 ? '#ff6b4a' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(cx, cy + 8, r - 16, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * frac));
  ctx.stroke();
  const kmh = Math.round(k.speed / MAX_SPEED * 186);
  text(ctx, String(kmh), cx, cy + 2, 44, CREAM, 'center');
  text(ctx, 'km/h', cx, cy + 34, 15, 'rgba(255,246,232,0.75)', 'center');
  if (k.boost > 0) text(ctx, '🔥 BOOST', cx, cy - 52, 18, '#ffb36b', 'center');
}

function drawCountdown(ctx, w, h, race, time) {
  const elapsed = 3.6 - race.countdown;
  const lights = elapsed > 2.6 ? 3 : elapsed > 1.6 ? 2 : elapsed > 0.6 ? 1 : 0;
  const top = h * 0.15;
  panel(ctx, w / 2 - 170, top, 340, 150, 22);
  text(ctx, 'ON THE GRID', w / 2, top + 30, 21, '#ffb36b', 'center');
  for (let i = 0; i < 3; i++) {
    const x = w / 2 + (i - 1) * 74, y = top + 82;
    const on = i < lights;
    if (on) {
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 44);
      glow.addColorStop(0, 'rgba(255,80,80,0.8)');
      glow.addColorStop(1, 'rgba(255,80,80,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 46, y - 46, 92, 92);
    }
    ctx.fillStyle = on ? '#ff4757' : 'rgba(255,246,232,0.18)';
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,232,0.5)';
    ctx.lineWidth = 3; ctx.stroke();
  }
  const pulse = 0.75 + Math.sin(time * 6) * 0.25;
  ctx.globalAlpha = pulse;
  panel(ctx, w / 2 - 168, top + 160, 336, 38, 19);
  text(ctx, 'Hold ↑ to rev · release on GO!', w / 2, top + 180, 18, '#ffd98a', 'center');
  ctx.globalAlpha = 1;
}

function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(29,27,58,0.55)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 190, h / 2 - 110, 380, 220, 24);
  text(ctx, '⏸ PAUSED', w / 2, h / 2 - 58, 40, CREAM, 'center');
  text(ctx, 'P / Esc — resume', w / 2, h / 2 - 4, 20, '#ffd98a', 'center', 'normal');
  text(ctx, 'R — restart race', w / 2, h / 2 + 30, 20, '#ffd98a', 'center', 'normal');
  text(ctx, 'M — mute', w / 2, h / 2 + 64, 20, '#ffd98a', 'center', 'normal');
}

function drawTitle(ctx, w, h, race, time) {
  const grad = ctx.createLinearGradient(0, 0, w * 0.72, 0);
  grad.addColorStop(0, 'rgba(29,27,58,0.88)');
  grad.addColorStop(0.75, 'rgba(29,27,58,0.55)');
  grad.addColorStop(1, 'rgba(29,27,58,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  text(ctx, '🏮 LANTERN BAY', 54, 92, 58, '#ffd98a');
  text(ctx, 'GRAND PRIX', 54, 152, 58, CREAM);
  text(ctx, 'Eight karts, three laps, one sunset lagoon.', 56, 196, 21, 'rgba(255,246,232,0.9)', 'left', 'normal');
  text(ctx, 'Drift the hairpin, grab lantern orbs, rocket your rivals —', 56, 224, 19, 'rgba(255,246,232,0.8)', 'left', 'normal');
  text(ctx, 'and cross the chequered line first.', 56, 250, 19, 'rgba(255,246,232,0.8)', 'left', 'normal');

  const rows = [
    ['↑ / W', 'accelerate'], ['← → / A D', 'steer'],
    ['Shift + steer', 'drift — release for boost'], ['Space / X', 'use item'],
    ['↓ / S', 'brake'], ['P pause · R restart · M mute', ''],
  ];
  rows.forEach(([key, what], i) => {
    const y = 300 + i * 34;
    panel(ctx, 54, y - 14, 196, 28, 9);
    text(ctx, key, 66, y + 1, 16, '#ffd98a');
    if (what) text(ctx, what, 264, y + 1, 17, 'rgba(255,246,232,0.9)', 'left', 'normal');
  });

  const bx = 54, by = h - 118, bw = 300, bh = 64;
  const pulse = 0.5 + Math.sin(time * 4) * 0.5;
  ctx.fillStyle = `rgb(${Math.round(255 - pulse * 18)},${Math.round(107 + pulse * 22)},74)`;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 18); ctx.fill();
  ctx.strokeStyle = '#fff6e8'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '🏁 START RACE', bx + bw / 2, by + bh / 2 + 1, 28, '#ffffff', 'center');
  text(ctx, 'or press Enter', bx + bw + 18, by + bh / 2, 17, 'rgba(255,246,232,0.85)', 'left', 'normal');
  // Rival roster along the bottom right.
  race.karts.slice(1).forEach((o, i) => {
    const x = w - 430 + i * 58, y = h - 44;
    ctx.fillStyle = o.body;
    ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,232,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, o.name, x, y + 30, 13, CREAM, 'center');
  });
  return [{ x: bx, y: by, w: bw, h: bh, action: 'start' }];
}

function drawResults(ctx, w, h, race) {
  const k = race.player;
  const pw = 460, ph = 504;
  const x = w - pw - 36, y = (h - ph) / 2;
  panel(ctx, x, y, pw, ph, 24);
  const headline = k.place === 1 ? '🏆 YOU WIN!' : `${ordinal(k.place).toUpperCase()} PLACE`;
  text(ctx, headline, x + pw / 2, y + 48, 42, k.place === 1 ? '#ffd23f' : CREAM, 'center');
  text(ctx, `Lantern Bay Grand Prix · ${fmtTime(k.finishTime)}`, x + pw / 2, y + 86, 17,
    'rgba(255,246,232,0.8)', 'center', 'normal');
  (race.order || race.karts).forEach((o, i) => {
    const ry = y + 128 + i * 38;
    if (o.isPlayer) {
      ctx.fillStyle = 'rgba(255,107,74,0.5)';
      ctx.beginPath(); ctx.roundRect(x + 18, ry - 16, pw - 36, 33, 10); ctx.fill();
    }
    text(ctx, `${i + 1}`, x + 42, ry, 20, 'rgba(255,246,232,0.85)', 'center');
    ctx.fillStyle = o.body;
    ctx.beginPath(); ctx.arc(x + 76, ry, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, o.name, x + 98, ry, 21);
    let result;
    if (o.finished) {
      result = o === k || i === 0 ? fmtTime(o.finishTime)
        : `+${(o.finishTime - (race.order[0].finishTime ?? o.finishTime)).toFixed(1)}s`;
    } else {
      const gap = Math.max(0, (k.progress - o.progress) / 12400);
      result = `+${gap.toFixed(1)}s …`;
    }
    text(ctx, result, x + pw - 30, ry, 19, '#ffd98a', 'right');
  });
  text(ctx, `Your best lap ${fmtTime(k.bestLap)}`, x + pw / 2, y + ph - 92, 18,
    'rgba(255,246,232,0.9)', 'center', 'normal');
  const bx = x + pw / 2 - 130, by = y + ph - 70, bw = 260, bh = 52;
  ctx.fillStyle = '#ff6b4a';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 16); ctx.fill();
  ctx.strokeStyle = '#fff6e8'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, '↻ RACE AGAIN', bx + bw / 2, by + bh / 2 + 1, 24, '#ffffff', 'center');
  return [{ x: bx, y: by, w: bw, h: bh, action: 'start' }];
}
