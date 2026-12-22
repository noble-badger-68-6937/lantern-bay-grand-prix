// Pseudo-3D renderer: sunset sky, projected road segments, sprites, karts.
import {
  SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, FOG_DENSITY, PLAYER_Z,
  PAL, clamp, lerp, makeRng,
} from './config.js';
import { SPRITE_W } from './sprites.js';
import { wrapZ } from './track.js';

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

export class Renderer {
  constructor(canvas, sprites) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sprites = sprites;
    const rng = makeRng(31337);
    this.stars = Array.from({ length: 90 }, () => [rng(), rng() * 0.42, 0.6 + rng() * 1.7]);
    this.clouds = Array.from({ length: 9 }, (_, i) => [rng(), 0.1 + rng() * 0.3, 0.7 + rng(), i]);
    this.sparkles = Array.from({ length: 70 }, () => [rng(), rng()]);
    this.time = 0;
  }

  project(p, cameraX, cameraY, cameraZ, w, h) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = p.world.y - cameraY;
    p.camera.z = p.world.z - cameraZ;
    p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
    p.screen.x = Math.round(w / 2 + p.screen.scale * p.camera.x * w / 2);
    p.screen.y = Math.round(h / 2 - p.screen.scale * p.camera.y * h / 2);
    p.screen.w = Math.round(p.screen.scale * ROAD_W * w / 2);
  }

  draw(race, dt) {
    this.time += dt;
    const { ctx, canvas } = this;
    const w = canvas.width, h = canvas.height;
    ctx.save();
    if (race.shake > 0) {
      const s = race.shake * 14;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    this.drawSky(race, w, h);
    const drawn = this.drawRoad(race, w, h);
    this.drawWorld(race, w, h, drawn);
    if (race.phase !== 'title') this.drawPlayerKart(race, w, h);
    else this.drawPlayerKart(race, w, h);
    this.drawAtmosphere(race, w, h);
    ctx.restore();
  }

  drawSky(race, w, h) {
    const { ctx } = this;
    const horizon = h * 0.52;
    const grad = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
    grad.addColorStop(0, PAL.skyTop);
    grad.addColorStop(0.42, PAL.skyMid);
    grad.addColorStop(0.74, PAL.skyLow);
    grad.addColorStop(1, PAL.horizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars fading toward the horizon.
    for (const [sx, sy, sr] of this.stars) {
      const x = ((sx - race.skyOff * 0.35) % 1 + 1) % 1 * w;
      ctx.globalAlpha = clamp(0.85 - sy * 1.7, 0.08, 0.85);
      ctx.fillStyle = '#fff6e8';
      ctx.beginPath(); ctx.arc(x, sy * h, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Big low sun with glow and pink bands, drifting against the bends.
    const sunX = w * (0.68 - ((race.skyOff % 1 + 1) % 1) * 0.22);
    const sunY = horizon - h * 0.13;
    const sunR = h * 0.155;
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 3.1);
    glow.addColorStop(0, 'rgba(255,190,110,0.75)');
    glow.addColorStop(1, 'rgba(255,140,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 3.2, sunY - sunR * 3.2, sunR * 6.4, sunR * 6.4);
    const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunGrad.addColorStop(0, '#ffe8a3');
    sunGrad.addColorStop(0.6, '#ffb36b');
    sunGrad.addColorStop(1, '#ff7e67');
    ctx.fillStyle = sunGrad;
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(232,93,117,0.55)';
    for (let i = 0; i < 4; i++) ctx.fillRect(sunX - sunR, sunY + sunR * (0.18 + i * 0.22), sunR * 2, 3 + i * 2.4);
    ctx.restore();

    // Banded clouds.
    for (const [cx, cy, cs] of this.clouds) {
      const x = (((cx - race.skyOff * 0.6 - this.time * 0.0016) % 1.25) + 1.25) % 1.25 * w - w * 0.12;
      const y = cy * h;
      ctx.fillStyle = 'rgba(255,190,170,0.5)';
      for (const [dx, dy, rx, ry] of [[0, 0, 74, 15], [-48, 6, 48, 11], [52, 7, 54, 12], [4, -11, 44, 12]]) {
        ctx.beginPath();
        ctx.ellipse(x + dx * cs, y + dy * cs, rx * cs, ry * cs, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(122,61,143,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y + 10 * cs, 76 * cs, 9 * cs, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Island silhouette with parallax, then the lagoon.
    ctx.fillStyle = '#4a3566';
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= w; x += 32) {
      const t = x / w + race.hillOff;
      const y = horizon - 14 - Math.abs(Math.sin(t * 9.2)) * h * 0.075 - Math.sin(t * 23) * 7;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, horizon);
    ctx.closePath(); ctx.fill();
    const sea = ctx.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, '#e88a7a');
    sea.addColorStop(0.16, PAL.sea);
    sea.addColorStop(1, PAL.seaDeep);
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, w, h - horizon);
    ctx.fillStyle = 'rgba(255,230,180,0.75)';
    for (const [sx, sy] of this.sparkles) {
      const x = ((sx - race.hillOff * 0.4) % 1 + 1) % 1 * w;
      const y = horizon + 6 + sy * (h - horizon) * 0.5;
      const len = 5 + sy * 22;
      ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(this.time * 1.7 + sx * 40));
      ctx.fillRect(x, y, len, 2);
    }
    ctx.globalAlpha = 1;
  }

  drawRoad(race, w, h) {
    const { ctx } = this;
    const segments = race.segments;
    const N = segments.length;
    const position = race.position;
    const base = race.segmentAt(position);
    const basePct = (wrapZ(position, race.trackLength) % SEG_LEN) / SEG_LEN;
    const playerSeg = race.segmentAt(position + PLAYER_Z);
    const playerPct = ((wrapZ(position + PLAYER_Z, race.trackLength)) % SEG_LEN) / SEG_LEN;
    const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);

    let maxy = h;
    let x = 0;
    let dx = -(base.curve * basePct);
    const drawn = [];
    for (let n = 0; n < DRAW_DIST; n++) {
      const seg = segments[(base.index + n) % N];
      seg.looped = seg.index < base.index;
      seg.fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2));
      seg.clip = maxy;
      const cameraZ = position - (seg.looped ? race.trackLength : 0);
      this.project(seg.p1, race.player.offset * ROAD_W - x, CAM_H + playerY, cameraZ, w, h);
      this.project(seg.p2, race.player.offset * ROAD_W - x - dx, CAM_H + playerY, cameraZ, w, h);
      x += dx;
      dx += seg.curve;
      seg.drawn = false;
      if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      this.renderSegment(ctx, w, seg);
      seg.drawn = true;
      drawn.push(seg);
      maxy = seg.p1.screen.y;
    }
    return drawn;
  }

  renderSegment(ctx, w, seg) {
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const a = seg.color === 'A';
    // Sand island strip full width, sea beyond, grass verge, rumble, asphalt.
    ctx.fillStyle = a ? PAL.sand : PAL.sandAlt;
    ctx.fillRect(0, p2.y, w, p1.y - p2.y);
    const seaEdge1 = p1.w * 4.8, seaEdge2 = p2.w * 4.8;
    polygon(ctx, 0, p1.y, p1.x - seaEdge1, p1.y, p2.x - seaEdge2, p2.y, 0, p2.y, PAL.sea);
    polygon(ctx, w, p1.y, p1.x + seaEdge1, p1.y, p2.x + seaEdge2, p2.y, w, p2.y, PAL.sea);
    polygon(ctx, p1.x - p1.w * 1.65, p1.y, p1.x + p1.w * 1.65, p1.y,
      p2.x + p2.w * 1.65, p2.y, p2.x - p2.w * 1.65, p2.y, a ? PAL.grass : PAL.grassAlt);
    const r1 = p1.w * 1.14, r2 = p2.w * 1.14;
    polygon(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y,
      a ? PAL.rumbleA : PAL.rumbleB);
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      a ? PAL.road : PAL.roadAlt);
    if (a) {
      for (const lane of [-0.34, 0.34]) {
        const lw1 = Math.max(1, p1.w * 0.018), lw2 = Math.max(1, p2.w * 0.018);
        polygon(ctx, p1.x + lane * p1.w - lw1, p1.y, p1.x + lane * p1.w + lw1, p1.y,
          p2.x + lane * p2.w + lw2, p2.y, p2.x + lane * p2.w - lw2, p2.y, PAL.lane);
      }
    }
    if (seg.index <= 1) this.chequered(ctx, seg);
    if (seg.fog > 0.01) {
      ctx.globalAlpha = seg.fog * 0.82;
      ctx.fillStyle = PAL.fog;
      ctx.fillRect(0, p2.y, w, p1.y - p2.y);
      ctx.globalAlpha = 1;
    }
  }

  chequered(ctx, seg) {
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const cols = 10;
    for (let i = 0; i < cols; i++) {
      const t1 = -1 + (i / cols) * 2, t2 = -1 + ((i + 1) / cols) * 2;
      polygon(ctx,
        p1.x + t1 * p1.w, p1.y, p1.x + t2 * p1.w, p1.y,
        p2.x + t2 * p2.w, p2.y, p2.x + t1 * p2.w, p2.y,
        (i + seg.index) % 2 ? '#1d1b3a' : '#fff6e8');
    }
  }

  // Screen position of a point at (z, offset) inside its segment.
  pointOn(seg, z, offset, w) {
    const pct = ((z % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
    const roadW = lerp(seg.p1.screen.w, seg.p2.screen.w, pct);
    return {
      scale,
      x: lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + offset * roadW,
      y: lerp(seg.p1.screen.y, seg.p2.screen.y, pct),
      roadW,
    };
  }

  drawWorld(race, w, h, drawn) {
    const { ctx } = this;
    // Back to front so nearer objects paint over farther ones.
    for (let i = drawn.length - 1; i >= 0; i--) {
      const seg = drawn[i];
      for (const sprite of seg.sprites) this.drawSprite(race, seg, sprite, w);
      for (const slick of seg.slicks) this.drawSlick(seg, slick, w);
      for (const orb of seg.orbs) {
        if (orb.taken > race.raceTime && race.phase === 'racing') continue;
        this.drawOrb(seg, orb, w);
      }
      for (const kart of race.karts) {
        if (kart.isPlayer) continue;
        if (race.segmentAt(kart.z) === seg) this.drawRivalKart(race, seg, kart, w);
      }
      for (const rocket of race.rockets) {
        if (race.segmentAt(rocket.z) === seg) this.drawRocket(seg, rocket, w);
      }
      for (const p of race.particles) {
        if (race.segmentAt(p.z) === seg) this.drawParticle(seg, p, w);
      }
    }
  }

  drawSprite(race, seg, sprite, w) {
    const img = this.sprites[sprite.kind];
    if (!img) return;
    const { ctx } = this;
    const scale = seg.p1.screen.scale;
    const destW = scale * SPRITE_W[sprite.kind] * sprite.scale * ROAD_W * w / 2;
    if (destW < 2) return;
    const destH = destW * img.height / img.width;
    const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_W * w / 2 - destW / 2;
    let destY = seg.p1.screen.y - destH;
    if (sprite.kind === 'balloon') destY -= destH * 0.95 + Math.sin(this.time * 0.7 + seg.index) * 6;
    if (destX + destW < 0 || destX > w) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, seg.clip);
    ctx.clip();
    if ((sprite.kind === 'lantern' || sprite.kind === 'chevron') && sprite.offset > 0) {
      ctx.translate(destX + destW, destY);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, destW, destH);
    } else {
      ctx.drawImage(img, destX, destY, destW, destH);
    }
    ctx.restore();
  }

  drawOrb(seg, orb, w) {
    const { ctx } = this;
    const pt = this.pointOn(seg, seg.index * SEG_LEN + SEG_LEN / 2, orb.offset, w);
    const r = Math.min(46, pt.scale * 0.115 * ROAD_W * w / 2);
    if (r < 2) return;
    const bob = Math.sin(this.time * 3.2 + seg.index + orb.offset * 4) * r * 0.16;
    const cy = pt.y - r * 1.55 + bob;
    const glow = ctx.createRadialGradient(pt.x, cy, r * 0.2, pt.x, cy, r * 2.1);
    glow.addColorStop(0, 'rgba(255,220,140,0.9)');
    glow.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(pt.x - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
    const body = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    body.addColorStop(0, '#ffe8a3');
    body.addColorStop(0.55, '#ffb36b');
    body.addColorStop(1, '#f27059');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(pt.x, cy, r * 0.82, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,60,40,0.6)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath(); ctx.ellipse(pt.x, cy, r * 0.45, r, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff6e8';
    ctx.font = `bold ${Math.max(9, r * 0.85)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', pt.x, cy + r * 0.04);
  }

  drawSlick(seg, slick, w) {
    const { ctx } = this;
    const pt = this.pointOn(seg, seg.index * SEG_LEN + SEG_LEN / 2, slick.offset, w);
    const rx = pt.roadW * 0.3;
    if (rx < 2) return;
    ctx.fillStyle = 'rgba(18,16,40,0.88)';
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, rx, rx * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(131,56,236,0.5)';
    ctx.beginPath(); ctx.ellipse(pt.x - rx * 0.3, pt.y - rx * 0.05, rx * 0.4, rx * 0.09, -0.2, 0, Math.PI * 2); ctx.fill();
  }

  drawRivalKart(race, seg, kart, w) {
    const { ctx } = this;
    const pt = this.pointOn(seg, kart.z, kart.offset, w);
    const destW = pt.scale * 0.48 * ROAD_W * w / 2;
    if (destW < 4) return;
    const img = this.sprites.karts[kart.idx];
    const destH = destW * img.height / img.width;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, seg.clip + destH * 0.2); ctx.clip();
    ctx.translate(pt.x, pt.y);
    if (kart.spin > 0) ctx.rotate(Math.sin((1.5 - kart.spin) * 9) * 0.85 * kart.spinDir);
    else ctx.rotate(kart.steerVis * 0.07);
    if (kart.boost > 0) this.flames(destW, destH, 0.8);
    ctx.drawImage(img, -destW / 2, -destH, destW, destH);
    ctx.restore();
    if (kart.shield > 0) this.shieldBubble(pt.x, pt.y - destH * 0.52, destW * 0.58);
    if (destW > 64) {
      ctx.font = `bold ${clamp(destW * 0.11, 12, 21)}px system-ui, sans-serif`;
      const label = `${kart.place} ${kart.name}`;
      const tw = ctx.measureText(label).width;
      const ly = pt.y - destH - 12;
      ctx.fillStyle = 'rgba(29,27,58,0.68)';
      ctx.beginPath(); ctx.roundRect(pt.x - tw / 2 - 8, ly - 13, tw + 16, 24, 12); ctx.fill();
      ctx.fillStyle = '#fff6e8';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, pt.x, ly);
    }
  }

  flames(destW, destH, strength) {
    const { ctx } = this;
    for (const dx of [-destW * 0.17, destW * 0.17]) {
      const len = destH * (0.42 + Math.random() * 0.3) * strength;
      const grad = ctx.createLinearGradient(0, -destH * 0.08, 0, len);
      grad.addColorStop(0, 'rgba(255,240,180,0.95)');
      grad.addColorStop(0.45, 'rgba(255,150,60,0.85)');
      grad.addColorStop(1, 'rgba(240,70,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(dx - destW * 0.055, -destH * 0.1);
      ctx.lineTo(dx + destW * 0.055, -destH * 0.1);
      ctx.lineTo(dx, len);
      ctx.closePath(); ctx.fill();
    }
  }

  shieldBubble(x, y, r) {
    const { ctx } = this;
    const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
    grad.addColorStop(0, 'rgba(200,245,255,0.1)');
    grad.addColorStop(0.8, 'rgba(120,220,255,0.18)');
    grad.addColorStop(1, 'rgba(120,220,255,0.5)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(190,240,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.42, y - r * 0.5, r * 0.2, r * 0.1, -0.6, 0, Math.PI * 2); ctx.fill();
  }

  drawRocket(seg, rocket, w) {
    const { ctx } = this;
    const pt = this.pointOn(seg, rocket.z, rocket.offset, w);
    const r = clamp(pt.scale * 0.09 * ROAD_W * w / 2, 5, 38);
    const cy = pt.y - r * 1.7;
    const glow = ctx.createRadialGradient(pt.x, cy, 2, pt.x, cy, r * 2.2);
    glow.addColorStop(0, 'rgba(255,200,120,0.9)');
    glow.addColorStop(1, 'rgba(255,120,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(pt.x - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
    ctx.fillStyle = '#f27059';
    ctx.beginPath(); ctx.ellipse(pt.x, cy, r * 0.72, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.ellipse(pt.x, cy - r * 0.2, r * 0.42, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.font = `${r * 1.15}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🚀', pt.x, cy);
  }

  drawParticle(seg, p, w) {
    const { ctx } = this;
    const pt = this.pointOn(seg, p.z, p.offset, w);
    // Cap the base size or near-camera flames become giant eggs.
    const base = Math.min(380, pt.scale * 0.34 * ROAD_W * w / 2);
    if (base < 2) return;
    const t = p.age / p.life;
    const alpha = clamp(1 - t, 0, 1);
    if (p.kind === 'confetti') {
      const size = base * 0.09 * p.size + 3;
      const y = pt.y - base * (0.55 + (p.y - 0.55) * 0.6 + p.age * 0.12) - p.age * base * 0.1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, y - p.age * 18);
      ctx.rotate(p.age * 7 + p.hue);
      ctx.fillStyle = `hsl(${p.hue}, 90%, 65%)`;
      ctx.fillRect(-size / 2, -size / 4, size, size / 2);
      ctx.restore();
      return;
    }
    const r = base * p.size * (p.kind === 'flame' ? 0.16 : 0.2) * (0.6 + t * 0.9);
    const y = pt.y - base * 0.12 - p.y * base * 0.34;
    const colours = {
      smoke: `rgba(230,225,235,${0.42 * alpha})`,
      dust: `rgba(242,207,154,${0.55 * alpha})`,
      flame: `rgba(255,${Math.round(170 - t * 90)},60,${0.8 * alpha})`,
      spark: `rgba(255,220,120,${0.95 * alpha})`,
      trail: `rgba(255,190,130,${0.6 * alpha})`,
    };
    ctx.fillStyle = colours[p.kind] || colours.smoke;
    ctx.beginPath(); ctx.arc(pt.x, y, Math.max(1.5, r), 0, Math.PI * 2); ctx.fill();
    if (p.kind === 'spark') {
      ctx.strokeStyle = `rgba(255,240,190,${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.x - r * 1.7, y); ctx.lineTo(pt.x + r * 1.7, y);
      ctx.moveTo(pt.x, y - r * 1.7); ctx.lineTo(pt.x, y + r * 1.7);
      ctx.stroke();
    }
  }

  drawPlayerKart(race, w, h) {
    const { ctx } = this;
    const kart = race.player;
    const img = this.sprites.karts[0];
    const destW = Math.min(340, w * 0.27);
    const destH = destW * img.height / img.width;
    const bounce = race.phase === 'racing' || race.phase === 'finished'
      ? Math.sin(this.time * 31) * clamp(kart.speed / 12400, 0, 1) * 2.2 : 0;
    const x = w / 2 + kart.steerVis * destW * 0.06;
    const y = h - destH * 0.97 + bounce;
    ctx.save();
    ctx.translate(x, y + destH);
    if (kart.spin > 0) ctx.rotate(Math.sin((1.5 - kart.spin) * 9) * 0.7 * kart.spinDir);
    else {
      ctx.rotate(kart.steerVis * 0.045);
      ctx.transform(1, 0, kart.steerVis * -0.05, 1, 0, 0); // lean into the steer
    }
    ctx.drawImage(img, -destW / 2, -destH, destW, destH);
    if (kart.boost > 0) this.flames(destW * 1.8, destH, 1.15);
    ctx.restore();
    if (kart.shield > 0) this.shieldBubble(x, y + destH * 0.48, destW * 0.6);
  }

  drawAtmosphere(race, w, h) {
    const { ctx } = this;
    if (race.player.boost > 0 && race.phase === 'racing') {
      ctx.strokeStyle = 'rgba(255,246,232,0.2)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2 + Math.sin(this.time * 9 + i) * 0.08;
        const r1 = h * (0.52 + (i % 4) * 0.07);
        const r2 = r1 + h * 0.16;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(a) * r1 * 1.45, h / 2 + Math.sin(a) * r1);
        ctx.lineTo(w / 2 + Math.cos(a) * r2 * 1.45, h / 2 + Math.sin(a) * r2);
        ctx.stroke();
      }
    }
    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.52, w / 2, h / 2, h * 1.05);
    vignette.addColorStop(0, 'rgba(29,27,58,0)');
    vignette.addColorStop(1, 'rgba(29,27,58,0.34)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }
}
