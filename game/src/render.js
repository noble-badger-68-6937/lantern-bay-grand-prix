// Renderer: projected-segment pseudo-3D. A sunset sky with sun, balloons
// and lagoon, a sand causeway with sea on both sides, palm and lantern
// sprites, the eight karts, item orbs, slicks, rockets and particles.
import {
  SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, FOG_DENSITY, PLAYER_Z,
  PAL, clamp, lerp,
} from './config.js';
import { wrapZ } from './track.js';
import { SPRITE_W } from './sprites.js';

const fogFactor = (d) => 1 - Math.exp(-FOG_DENSITY * d * d);

function project(p, camX, camY, camZ, w, h) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = p.world.y - camY;
  p.camera.z = p.world.z - camZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(w / 2 + p.screen.scale * p.camera.x * w / 2);
  p.screen.y = Math.round(h / 2 - p.screen.scale * p.camera.y * h / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * w / 2);
}
function poly(g, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  g.fillStyle = color; g.beginPath();
  g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4);
  g.closePath(); g.fill();
}

export class Renderer {
  constructor(canvas, sprites) {
    this.canvas = canvas; this.g = canvas.getContext('2d');
    this.sprites = sprites; this.skyOff = 0; this.hillOff = 0;
    this.buttons = [];
  }
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight;
    this.canvas.width = this.w * dpr; this.canvas.height = this.h * dpr;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(race, dt) {
    const { g, w, h } = this;
    const player = race.player;
    const base = race.segmentAt(race.position);
    const basePct = (race.position % SEG_LEN) / SEG_LEN;
    const playerSeg = race.playerSegment();
    const playerPct = ((race.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
    const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
    const speedPct = player.speed / 12400;
    this.skyOff += base.curve * speedPct * dt * 0.6;
    this.hillOff += base.curve * speedPct * dt * 1.4;
    g.save();
    if (race.shake > 0) g.translate((Math.random() - 0.5) * race.shake * 14, (Math.random() - 0.5) * race.shake * 10);
    this.drawSky(race);
    this.drawRoad(race, base, basePct, playerY);
    this.drawPlayerKart(race);
    g.restore();
    if (player.boost > 0) this.speedLines(race);
    const vig = g.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
    vig.addColorStop(0, 'rgba(20,10,50,0)'); vig.addColorStop(1, 'rgba(20,10,50,0.34)');
    g.fillStyle = vig; g.fillRect(0, 0, w, h);
  }

  drawSky(race) {
    const { g, w, h } = this;
    const horizon = h * 0.52;
    const grad = g.createLinearGradient(0, 0, 0, horizon);
    grad.addColorStop(0, PAL.skyTop); grad.addColorStop(0.42, PAL.skyMid);
    grad.addColorStop(0.74, PAL.skyLow); grad.addColorStop(1, PAL.horizon);
    g.fillStyle = grad; g.fillRect(0, 0, w, horizon + 2);
    // stars fading near the top
    g.fillStyle = 'rgba(255,246,232,0.8)';
    for (let i = 0; i < 70; i++) {
      const x = ((i * 173.3 - this.skyOff * 30) % w + w) % w;
      const y = (i * 61.7) % (horizon * 0.4);
      g.globalAlpha = 0.25 + (i % 5) * 0.13;
      g.fillRect(x, y, 2, 2);
    }
    g.globalAlpha = 1;
    // the big setting sun, drifting with the curves
    const sunX = w * 0.72 - (this.skyOff * 90 % (w * 0.3)), sunY = horizon - h * 0.16;
    const glow = g.createRadialGradient(sunX, sunY, 10, sunX, sunY, h * 0.42);
    glow.addColorStop(0, 'rgba(255,233,168,0.95)'); glow.addColorStop(0.35, 'rgba(255,170,100,0.45)');
    glow.addColorStop(1, 'rgba(255,140,90,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, horizon);
    g.fillStyle = PAL.sun; g.beginPath(); g.arc(sunX, sunY, h * 0.085, 0, 7); g.fill();
    g.fillStyle = 'rgba(232,93,117,0.55)';
    for (let i = 0; i < 3; i++) g.fillRect(sunX - h * 0.09, sunY + h * (0.02 + i * 0.028), h * 0.18, 3);
    // banded clouds
    for (let i = 0; i < 9; i++) {
      const cx = (((i * 331 + 80 - this.skyOff * (40 + i * 7)) % (w + 360)) + w + 360) % (w + 360) - 180;
      const cy = h * (0.07 + (i % 4) * 0.075), cw = 130 + (i % 3) * 90;
      g.fillStyle = i % 2 ? 'rgba(255,180,150,0.5)' : 'rgba(122,61,143,0.55)';
      g.beginPath(); g.ellipse(cx, cy, cw / 2, 11 + (i % 3) * 4, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(cx + cw * 0.22, cy - 9, cw / 3.4, 9, 0, 0, 7); g.fill();
    }
    // distant island silhouettes + lagoon
    g.fillStyle = '#4a2c66';
    g.beginPath(); g.moveTo(0, horizon);
    for (let x = 0; x <= w; x += 32) {
      const t = (x + this.hillOff * 160) / w;
      g.lineTo(x, horizon - 14 - Math.abs(Math.sin(t * 9.1)) * h * 0.1 - Math.abs(Math.sin(t * 23.7)) * 12);
    }
    g.lineTo(w, horizon); g.closePath(); g.fill();
    const sea = g.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, '#2a9db0'); sea.addColorStop(0.25, PAL.sea); sea.addColorStop(1, PAL.seaDeep);
    g.fillStyle = sea; g.fillRect(0, horizon, w, h - horizon);
    g.fillStyle = 'rgba(255,210,140,0.5)';
    for (let i = 0; i < 46; i++) {
      const y = horizon + 6 + ((i * 47.3) % (h - horizon - 12));
      const x = ((i * 211.7 - this.hillOff * 60) % w + w) % w;
      g.fillRect(x, y, 14 + (i % 4) * 9, 2);
    }
    void race;
  }

  drawRoad(race, base, basePct, playerY) {
    const { g, w, h } = this;
    const track = race.track, segs = track.segments, N = segs.length;
    const playerX = race.player.offset * ROAD_W;
    let maxy = h, x = 0, dx = -(base.curve * basePct);
    const drawn = [];
    for (let n = 0; n < DRAW_DIST; n++) {
      const seg = segs[(base.index + n) % N];
      seg.looped = seg.index < base.index;
      seg.fog = fogFactor(n / DRAW_DIST);
      seg.clip = maxy;
      const camZ = race.position - (seg.looped ? track.trackLength : 0);
      project(seg.p1, playerX - x, CAM_H + playerY, camZ, w, h);
      project(seg.p2, playerX - x - dx, CAM_H + playerY, camZ, w, h);
      x += dx; dx += seg.curve;
      seg.drawn = false;
      if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      this.renderSegment(race, seg);
      seg.drawn = true;
      drawn.push(seg);
      maxy = seg.p1.screen.y;
    }
    // back to front: sprites, orbs, slicks, rockets, karts, particles
    for (let n = drawn.length - 1; n >= 0; n--) {
      const seg = drawn[n];
      for (const s of seg.sprites) this.drawSprite(race, seg, s);
      for (const orb of seg.orbs) if (orb.taken <= race.time) this.drawOrb(race, seg, orb);
      for (const s of seg.slicks) this.drawSlick(seg, s);
      for (const k of race.karts) {
        if (k.isPlayer) continue;
        if (race.segmentAt(k.z) === seg) this.drawKart(race, seg, k);
      }
      for (const r of race.rockets) if (race.segmentAt(r.z) === seg) this.drawRocket(race, seg, r);
      for (const pt of race.particles) if (race.segmentAt(pt.z) === seg) this.drawParticle(race, seg, pt);
    }
  }

  renderSegment(race, seg) {
    const { g, w } = this;
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const band = seg.color;
    const r1 = p1.w / 7, r2 = p2.w / 7;               // rumble widths
    const l1 = p1.w / 38, l2 = p2.w / 38;             // lane-line widths
    // sand island, then sea beyond the causeway edge
    poly(g, 0, p2.y, w, p2.y, w, p1.y, 0, p1.y, band === 'A' ? PAL.sandA : PAL.sandB);
    const seaEdge = 4.8;
    poly(g, 0, p2.y, p2.x - p2.w * seaEdge, p2.y, p1.x - p1.w * seaEdge, p1.y, 0, p1.y,
      band === 'A' ? '#1e8a99' : '#1a7d8f');
    poly(g, p2.x + p2.w * seaEdge, p2.y, w, p2.y, w, p1.y, p1.x + p1.w * seaEdge, p1.y,
      band === 'A' ? '#1e8a99' : '#1a7d8f');
    // grass verges inside the sand
    poly(g, p2.x - p2.w * 1.65, p2.y, p2.x + p2.w * 1.65, p2.y, p1.x + p1.w * 1.65, p1.y, p1.x - p1.w * 1.65, p1.y,
      band === 'A' ? PAL.grassA : PAL.grassB);
    // rumble strips + asphalt
    poly(g, p2.x - p2.w - r2, p2.y, p2.x - p2.w, p2.y, p1.x - p1.w, p1.y, p1.x - p1.w - r1, p1.y,
      band === 'A' ? PAL.rumbleA : PAL.rumbleB);
    poly(g, p2.x + p2.w + r2, p2.y, p2.x + p2.w, p2.y, p1.x + p1.w, p1.y, p1.x + p1.w + r1, p1.y,
      band === 'A' ? PAL.rumbleA : PAL.rumbleB);
    const isStart = seg.index < 2;
    poly(g, p2.x - p2.w, p2.y, p2.x + p2.w, p2.y, p1.x + p1.w, p1.y, p1.x - p1.w, p1.y,
      isStart ? '#3c3f57' : (band === 'A' ? PAL.roadA : PAL.roadB));
    if (isStart) {  // chequered start/finish line
      const cols = 12;
      for (let i = 0; i < cols; i++) {
        const t0 = -1 + (i / cols) * 2, t1 = -1 + ((i + 1) / cols) * 2;
        poly(g, p2.x + p2.w * t0, p2.y, p2.x + p2.w * t1, p2.y,
          p1.x + p1.w * t1, p1.y, p1.x + p1.w * t0, p1.y,
          (i + seg.index) % 2 ? '#1d1b3a' : '#fff6e8');
      }
    } else if (band === 'A') {
      for (const t of [-0.34, 0.34])
        poly(g, p2.x + p2.w * t - l2, p2.y, p2.x + p2.w * t + l2, p2.y,
          p1.x + p1.w * t + l1, p1.y, p1.x + p1.w * t - l1, p1.y, PAL.lane);
    }
    if (seg.fog > 0.02) {
      g.globalAlpha = seg.fog * 0.82;
      g.fillStyle = '#e88a7a';
      g.fillRect(0, p2.y, w, p1.y - p2.y);
      g.globalAlpha = 1;
    }
    void race;
  }

  // Screen position of a world point on a drawn segment.
  place(seg, offset, pct = 0) {
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const scale = lerp(p1.scale, p2.scale, pct);
    return {
      x: lerp(p1.x, p2.x, pct) + scale * offset * ROAD_W * this.w / 2,
      y: lerp(p1.y, p2.y, pct),
      scale, roadW: lerp(p1.w, p2.w, pct),
    };
  }

  drawSprite(race, seg, s) {
    const img = this.sprites[s.type];
    const pos = this.place(seg, s.offset);
    const destW = pos.scale * SPRITE_W[s.type] * s.scale * ROAD_W * this.w / 2;
    if (destW < 3) return;
    const destH = destW * img.height / img.width;
    let destY = pos.y - destH;
    if (s.type === 'balloon') destY -= destH * 0.9 + Math.sin(race.time * 0.5 + s.offset) * 6;
    const clipH = seg.clip ? Math.max(0, destY + destH - seg.clip) : 0;
    if (clipH >= destH) return;
    const { g } = this;
    g.save();
    g.globalAlpha = 1 - seg.fog * 0.85;
    if (s.offset > 0 && (s.type === 'lantern' || s.type === 'chevron')) {
      g.translate(pos.x, 0); g.scale(-1, 1); g.translate(-pos.x, 0);
    }
    g.drawImage(img, 0, 0, img.width, img.height * (1 - clipH / destH),
      pos.x - destW / 2, destY, destW, destH - clipH);
    g.restore();
  }

  drawOrb(race, seg, orb) {
    const { g } = this;
    const pos = this.place(seg, orb.offset);
    const r = clamp(pos.scale * 0.115 * ROAD_W * this.w / 2, 1.5, 46);
    const bob = Math.sin(race.time * 3.2 + seg.index + orb.offset * 4) * r * 0.22;
    const y = pos.y - r * 2.1 + bob;
    g.save(); g.globalAlpha = 1 - seg.fog * 0.85;
    const glow = g.createRadialGradient(pos.x, y, 1, pos.x, y, r * 2.4);
    glow.addColorStop(0, 'rgba(255,220,150,0.95)'); glow.addColorStop(1, 'rgba(255,150,80,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(pos.x, y, r * 2.4, 0, 7); g.fill();
    const body = g.createRadialGradient(pos.x - r * 0.3, y - r * 0.35, r * 0.2, pos.x, y, r);
    body.addColorStop(0, '#ffe9a8'); body.addColorStop(0.6, '#ffb36b'); body.addColorStop(1, '#ff7a4a');
    g.fillStyle = body; g.beginPath(); g.ellipse(pos.x, y, r * 0.82, r, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(160,60,40,0.6)'; g.lineWidth = Math.max(1, r * 0.07);
    for (const t of [-0.45, 0, 0.45]) {
      g.beginPath(); g.ellipse(pos.x, y, Math.abs(t) * r + r * 0.14, r, 0, 0, 7); g.stroke();
    }
    g.fillStyle = '#fff6e8';
    g.font = `900 ${Math.round(r * 1.05)}px system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('★', pos.x, y + r * 0.05);
    g.restore();
  }

  drawSlick(seg, s) {
    const { g } = this;
    const pos = this.place(seg, s.offset);
    const wdt = pos.roadW * 0.42;
    g.save(); g.globalAlpha = (1 - seg.fog * 0.85) * 0.92;
    g.fillStyle = '#241a4d';
    g.beginPath(); g.ellipse(pos.x, pos.y - wdt * 0.05, wdt / 2, wdt * 0.13, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(150,120,255,0.55)';
    g.beginPath(); g.ellipse(pos.x - wdt * 0.14, pos.y - wdt * 0.09, wdt * 0.18, wdt * 0.045, -0.2, 0, 7); g.fill();
    g.restore();
  }

  drawRocket(race, seg, r) {
    const { g } = this;
    const pct = ((r.z % SEG_LEN) / SEG_LEN);
    const pos = this.place(seg, r.offset, pct);
    const s = clamp(pos.scale * 0.3 * ROAD_W * this.w / 2, 3, 90);
    const y = pos.y - s * 1.5 + Math.sin(race.time * 16) * s * 0.06;
    g.save(); g.globalAlpha = 1 - seg.fog * 0.8; g.translate(pos.x, y);
    g.fillStyle = 'rgba(255,140,60,0.9)';
    g.beginPath(); g.moveTo(-s * 0.16, s * 0.3); g.lineTo(0, s * (0.85 + Math.random() * 0.3)); g.lineTo(s * 0.16, s * 0.3); g.fill();
    g.fillStyle = '#ff5a3c'; g.beginPath(); g.ellipse(0, 0, s * 0.34, s * 0.55, 0, 0, 7); g.fill();
    g.fillStyle = '#ffe9a8'; g.beginPath(); g.ellipse(0, -s * 0.34, s * 0.2, s * 0.3, 0, 0, 7); g.fill();
    g.fillStyle = '#fff6e8'; g.font = `900 ${Math.round(s * 0.5)}px system-ui`; g.textAlign = 'center';
    g.fillText('★', 0, s * 0.12);
    g.restore();
  }

  drawKart(race, seg, k) {
    const { g } = this;
    const pct = (k.z % SEG_LEN) / SEG_LEN;
    const pos = this.place(seg, k.offset, pct);
    const destW = pos.scale * 0.48 * ROAD_W * this.w / 2;
    if (destW < 4) return;
    const img = this.sprites.karts[k.idx];
    const destH = destW * img.height / img.width;
    const bounce = Math.abs(Math.sin(race.time * 17 + k.idx * 2)) * destH * 0.012 * (k.speed / 12400);
    g.save();
    g.globalAlpha = 1 - seg.fog * 0.85;
    g.translate(pos.x, pos.y - bounce);
    if (k.spin > 0) g.rotate(Math.sin(race.time * 15) * 0.65);
    else g.rotate(clamp(k.steerVis, -1, 1) * 0.045);
    g.drawImage(img, -destW / 2, -destH, destW, destH);
    if (k.shield > 0) {
      g.strokeStyle = 'rgba(120,225,255,0.9)'; g.lineWidth = Math.max(2, destW * 0.02);
      g.fillStyle = 'rgba(120,225,255,0.16)';
      g.beginPath(); g.ellipse(0, -destH * 0.46, destW * 0.58, destH * 0.58, 0, 0, 7);
      g.fill(); g.stroke();
    }
    g.restore();
    if (destW > 64) {  // name tag so the pack reads at a glance
      g.save(); g.globalAlpha = 1 - seg.fog * 0.7;
      g.font = `700 ${clamp(destW * 0.11, 11, 19)}px system-ui, sans-serif`;
      g.textAlign = 'center';
      const label = `${k.place} ${k.racer.name}`;
      const tw = g.measureText(label).width + 16;
      g.fillStyle = 'rgba(29,27,58,0.72)';
      g.beginPath(); g.roundRect(pos.x - tw / 2, pos.y - destH - 30, tw, 22, 11); g.fill();
      g.fillStyle = k.racer.body;
      g.beginPath(); g.arc(pos.x - tw / 2 + 11, pos.y - destH - 19, 5, 0, 7); g.fill();
      g.fillStyle = '#fff6e8'; g.fillText(label, pos.x + 6, pos.y - destH - 14);
      g.restore();
    }
  }

  drawParticle(race, seg, pt) {
    const { g } = this;
    const pct = (pt.z % SEG_LEN) / SEG_LEN;
    const pos = this.place(seg, pt.offset, pct);
    const age = 1 - pt.life / pt.max;
    const base = Math.min(380, pos.scale * ROAD_W * this.w / 2);
    g.save(); g.globalAlpha = (1 - seg.fog * 0.85) * (1 - age);
    if (pt.kind === 'smoke' || pt.kind === 'dust') {
      g.fillStyle = pt.kind === 'smoke' ? 'rgba(240,238,255,0.75)' : 'rgba(242,207,154,0.8)';
      const r = base * (0.1 + age * 0.22);
      g.beginPath(); g.arc(pos.x, pos.y - base * (0.08 + age * 0.3), Math.max(1.5, r), 0, 7); g.fill();
    } else if (pt.kind === 'flame') {
      g.fillStyle = age < 0.4 ? 'rgba(255,220,130,0.95)' : 'rgba(255,110,60,0.9)';
      const r = base * 0.13 * (1 - age * 0.5);
      g.beginPath(); g.ellipse(pos.x, pos.y - base * 0.12, Math.max(1.5, r * 0.7), Math.max(2, r * 1.5), 0, 0, 7); g.fill();
    } else if (pt.kind === 'spark') {
      g.fillStyle = '#ffe9a8';
      const r = Math.max(1.5, base * 0.035);
      g.beginPath(); g.arc(pos.x, pos.y - base * (0.2 + age * 0.55), r, 0, 7); g.fill();
    } else if (pt.kind === 'confetti') {
      g.fillStyle = `hsl(${pt.hue} 90% 65%)`;
      const s = Math.max(2, base * 0.05);
      g.save();
      g.translate(pos.x, pos.y - base * Math.max(0.04, (pt.y0 || 0.9) - age * 0.85));
      g.rotate(age * 9 + pt.hue);
      g.fillRect(-s / 2, -s / 4, s, s / 2);
      g.restore();
    } else if (pt.kind === 'trail') {
      g.fillStyle = 'rgba(255,200,140,0.85)';
      g.beginPath(); g.arc(pos.x, pos.y - base * 0.42, Math.max(1.5, base * 0.05 * (1 - age)), 0, 7); g.fill();
    }
    g.restore();
    void race;
  }

  drawPlayerKart(race) {
    const { g, w, h } = this;
    const p = race.player;
    const img = this.sprites.karts[0];
    const destW = Math.min(340, w * 0.27);
    const destH = destW * img.height / img.width;
    const bounce = Math.abs(Math.sin(race.time * 19)) * 3 * (p.speed / 12400);
    const lean = clamp(p.steerVis, -1, 1);
    g.save();
    g.translate(w / 2 + lean * -14, h - destH * 0.97 - bounce);
    if (p.spin > 0) g.rotate(Math.sin(race.time * 15) * 0.6);
    else { g.rotate(lean * 0.05); g.transform(1, 0, lean * (p.drift ? -0.16 : -0.05), 1, 0, 0); }
    if (p.boost > 0) {  // twin exhaust flames
      for (const fx of [-destW * 0.17, destW * 0.17]) {
        const fl = destH * (0.34 + Math.random() * 0.22);
        const grad = g.createLinearGradient(0, destH * 0.78, 0, destH * 0.78 + fl);
        grad.addColorStop(0, 'rgba(255,240,180,0.98)');
        grad.addColorStop(0.45, 'rgba(255,150,60,0.92)');
        grad.addColorStop(1, 'rgba(255,70,50,0)');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(fx - destW * 0.045, destH * 0.76);
        g.lineTo(fx, destH * 0.78 + fl);
        g.lineTo(fx + destW * 0.045, destH * 0.76);
        g.closePath(); g.fill();
      }
    }
    g.drawImage(img, -destW / 2, 0, destW, destH);
    if (p.shield > 0) {
      g.strokeStyle = 'rgba(120,225,255,0.95)'; g.lineWidth = 4;
      g.fillStyle = 'rgba(120,225,255,0.14)';
      g.beginPath(); g.ellipse(0, destH * 0.52, destW * 0.52, destH * 0.56, 0, 0, 7);
      g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(-destW * 0.2, destH * 0.28, destW * 0.16, destH * 0.1, -0.6, 0, 7); g.stroke();
    }
    g.restore();
  }

  speedLines(race) {
    const { g, w, h } = this;
    g.save(); g.strokeStyle = 'rgba(255,246,232,0.2)'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + race.time * 0.7;
      const r0 = h * (0.5 + (i % 3) * 0.07), r1 = r0 + 40 + (i % 4) * 14;
      g.beginPath();
      g.moveTo(w / 2 + Math.cos(a) * r0 * 1.5, h / 2 + Math.sin(a) * r0);
      g.lineTo(w / 2 + Math.cos(a) * r1 * 1.5, h / 2 + Math.sin(a) * r1);
      g.stroke();
    }
    g.restore();
  }
}
export { wrapZ };
