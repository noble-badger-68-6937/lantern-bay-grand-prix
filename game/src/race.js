// Race simulation: grid, countdown, player physics, rubber-band AI, items.
import {
  LAPS, SEG_LEN, PLAYER_Z, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL,
  OFFROAD_LIMIT, STEER, DRIFT_STEER, BOOST_SPEED, CENTRIFUGAL, RACERS,
  clamp, makeRng,
} from './config.js';
import { buildTrack, findSegment, wrapZ } from './track.js';

const SLOT_MAP = [3, 0, 4, 1, 5, 2, 6, 7]; // grid slot by racer index; player 4th

export class Race {
  constructor() {
    const track = buildTrack();
    this.segments = track.segments;
    this.trackLength = track.trackLength;
    this.minimap = track.minimap;
    this.phase = 'title';
    this.resetField();
    this.position = wrapZ(this.player.z - PLAYER_Z, this.trackLength);
  }

  segmentAt(z) { return findSegment(this.segments, z); }

  resetField() {
    this.rng = makeRng(20261222);
    this.raceTime = 0;
    this.countdown = 3.6;
    this.message = '';
    this.messageT = 0;
    this.particles = [];
    this.rockets = [];
    this.events = [];
    this.shake = 0;
    this.skyOff = 0;
    this.hillOff = 0;
    for (const seg of this.segments) {
      seg.slicks.length = 0;
      for (const orb of seg.orbs) orb.taken = 0;
    }
    this.karts = RACERS.map((r, i) => {
      const slot = SLOT_MAP[i];
      const row = Math.floor(slot / 2);
      const col = slot % 2;
      return {
        idx: i, name: r.name, body: r.body, trim: r.trim, helmet: r.helmet,
        skill: r.skill, home: r.home, isPlayer: i === 0,
        z: wrapZ(this.trackLength - (row + 1) * 2.1 * SEG_LEN, this.trackLength),
        offset: col === 0 ? -0.42 : 0.42,
        speed: 0, lap: 0, crossedHalf: true, progress: 0, place: slot + 1,
        item: null, shield: 0, boost: 0, spin: 0, spinDir: 1,
        drifting: false, driftCharge: 0, steerVis: 0,
        finished: false, finishTime: null, lapStart: 0, lastLap: null, bestLap: null,
        itemTimer: 5 + this.rng() * 7, wander: this.rng() * Math.PI * 2,
      };
    });
    this.player = this.karts[0];
    this.updateProgress();
    this.updatePlaces();
  }

  startRace() {
    this.resetField();
    this.phase = 'countdown';
    this.countdown = 3.6;
    this.position = wrapZ(this.player.z - PLAYER_Z, this.trackLength);
  }

  say(text, seconds = 2.4) {
    this.message = text;
    this.messageT = seconds;
  }

  progressOf(k) {
    // Continuous across the line: grid lap 0 sits just before progress 0.
    // A finisher sits just past 3 laps, earlier finishers ahead of later ones.
    if (k.finished) return LAPS * this.trackLength + Math.max(0, 1000 - (k.finishTime || 0));
    return (Math.min(k.lap, LAPS) - 1) * this.trackLength + k.z;
  }
  updateProgress() {
    for (const k of this.karts) k.progress = this.progressOf(k);
  }
  updatePlaces() {
    const order = [...this.karts].sort((a, b) => b.progress - a.progress);
    order.forEach((k, i) => { k.place = i + 1; });
    this.order = order;
  }

  drawItem(k) {
    // Trailing karts draw stronger comeback items.
    const roll = this.rng();
    if (k.place > 5) return roll < 0.42 ? 'rocket' : roll < 0.78 ? 'turbo' : roll < 0.9 ? 'shield' : 'slick';
    if (k.place > 2) return roll < 0.3 ? 'turbo' : roll < 0.58 ? 'rocket' : roll < 0.8 ? 'shield' : 'slick';
    return roll < 0.34 ? 'slick' : roll < 0.62 ? 'shield' : roll < 0.86 ? 'turbo' : 'rocket';
  }

  useItem(k) {
    if (!k.item || k.finished) return;
    const item = k.item;
    k.item = null;
    if (item === 'turbo') {
      k.boost = Math.max(k.boost, 1.7);
      this.burst(k, 'flame', 14);
      if (k.isPlayer) this.say('🌶 Chili Turbo!');
    } else if (item === 'shield') {
      k.shield = 9;
      if (k.isPlayer) this.say('🫧 Bubble Shield up');
    } else if (item === 'slick') {
      const seg = this.segmentAt(k.z - SEG_LEN * 1.2);
      seg.slicks.push({ offset: k.offset, owner: k.idx, born: this.raceTime });
      if (k.isPlayer) this.say('🖤 Ink Slick dropped');
    } else if (item === 'rocket') {
      const ahead = this.karts
        .filter((o) => o !== k && o.progress > k.progress)
        .sort((a, b) => a.progress - b.progress)[0];
      this.rockets.push({
        z: k.z + SEG_LEN, offset: k.offset, speed: 1.45 * MAX_SPEED,
        owner: k.idx, target: ahead ? ahead.idx : -1, life: 6,
      });
      if (k.isPlayer) this.say('🚀 Lantern Rocket away!');
    }
    this.events.push({ type: item, player: k.isPlayer });
  }

  hitKart(k, cause) {
    if (k.finished || k.spin > 0) return;
    if (k.shield > 0) {
      k.shield = 0;
      this.burst(k, 'spark', 16);
      this.events.push({ type: 'shieldBlock', player: k.isPlayer });
      if (k.isPlayer) this.say('🫧 Shield blocked it!');
      return;
    }
    k.spin = 1.5;
    k.spinDir = this.rng() < 0.5 ? -1 : 1;
    k.boost = 0;
    k.driftCharge = 0;
    this.burst(k, 'spark', 18);
    this.events.push({ type: 'spin', player: k.isPlayer, cause });
    if (k.isPlayer) { this.say('💫 Spun out!'); this.shake = 0.55; }
  }

  burst(k, kind, count) {
    for (let i = 0; i < count; i++) this.spawnParticle(kind, k.z, k.offset);
  }
  spawnParticle(kind, z, offset, extra = {}) {
    if (this.particles.length >= 500) this.particles.splice(0, this.particles.length - 499);
    const r = this.rng;
    this.particles.push({
      kind, z: wrapZ(z + (r() - 0.5) * SEG_LEN * 0.7, this.trackLength),
      offset: offset + (r() - 0.5) * 0.34,
      y: extra.y ?? r() * 0.4, vy: extra.vy ?? 0.4 + r() * 0.9,
      vx: (r() - 0.5) * 0.7, age: 0,
      life: extra.life ?? 0.55 + r() * 0.6,
      size: extra.size ?? 0.5 + r() * 0.8,
      hue: extra.hue ?? Math.floor(r() * 360),
    });
  }

  update(dt, input = {}) {
    if (this.messageT > 0) this.messageT -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.6);
    this.updateParticles(dt);

    if (this.phase === 'title') {
      this.position = wrapZ(this.position + dt * 900, this.trackLength);
      this.skyOff += dt * 0.004;
      return;
    }
    if (this.phase === 'paused') return;
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      this.position = wrapZ(this.player.z - PLAYER_Z, this.trackLength);
      if (this.countdown <= 0) {
        this.phase = 'racing';
        this.say('GO! 🏮', 1.4);
        this.events.push({ type: 'go', player: true });
      }
      return;
    }
    if (this.phase === 'finished') {
      // Player coasts; rivals keep racing so the table fills in behind.
      this.raceTime += dt;
      for (const k of this.karts) {
        if (k.isPlayer) this.drivePlayer(dt, { steer: 0, throttle: false });
        else this.driveAI(dt, k);
        this.advance(dt, k);
      }
      this.afterMove(dt);
      return;
    }
    // racing
    this.raceTime += dt;
    this.drivePlayer(dt, input);
    for (const k of this.karts) if (!k.isPlayer) this.driveAI(dt, k);
    for (const k of this.karts) this.advance(dt, k);
    this.afterMove(dt);
  }

  drivePlayer(dt, input) {
    const k = this.player;
    const seg = this.segmentAt(k.z);
    const speedPct = k.speed / MAX_SPEED;
    const steer = clamp(input.steer || 0, -1, 1);
    k.steerVis += (steer - k.steerVis) * Math.min(1, dt * 9);

    const wantDrift = !!input.drift && Math.abs(steer) > 0.25 && k.speed > 0.4 * MAX_SPEED && k.spin <= 0;
    if (wantDrift && !k.drifting) k.drifting = true;
    if (k.drifting) {
      if (!input.drift || k.speed <= 0.32 * MAX_SPEED) {
        if (k.driftCharge > 0.45) {
          k.boost = Math.max(k.boost, 0.5 + k.driftCharge * 0.55);
          this.say(k.driftCharge > 1.1 ? '🔥 SUPER DRIFT BOOST!' : '🔥 Drift boost!', 1.5);
          this.events.push({ type: 'boost', player: true });
          this.burst(k, 'flame', 16);
        }
        k.drifting = false;
        k.driftCharge = 0;
      } else {
        k.driftCharge = Math.min(1.6, k.driftCharge + dt * (0.55 + Math.abs(steer) * 0.5));
        if (this.rng() < 0.75) this.spawnParticle('smoke', k.z, k.offset);
        if (k.driftCharge > 0.45 && this.rng() < 0.6) this.spawnParticle('spark', k.z, k.offset);
      }
    }

    const steerRate = k.drifting ? DRIFT_STEER : STEER;
    const dx = steer * steerRate * dt * clamp(speedPct * 1.6, 0, 1.15);
    if (k.spin <= 0) k.offset += dx;
    // Centrifugal push flings the kart to the outside of a bend.
    k.offset -= seg.curve * speedPct * CENTRIFUGAL * dt * (k.drifting ? 0.55 : 1) * 0.62;
    k.offset = clamp(k.offset, -2.6, 2.6);

    const offroad = Math.abs(k.offset) > 1;
    if (k.spin > 0) {
      k.speed = Math.max(0, k.speed + BRAKE * 0.55 * dt);
    } else if (k.boost > 0) {
      k.speed = Math.min(BOOST_SPEED, k.speed + ACCEL * 1.7 * dt);
      if (this.rng() < 0.9) this.spawnParticle('flame', k.z - SEG_LEN * 0.4, k.offset);
    } else if (input.throttle) {
      k.speed = Math.min(MAX_SPEED, k.speed + ACCEL * dt);
    } else if (input.brake) {
      k.speed = Math.max(0, k.speed + BRAKE * dt);
    } else {
      k.speed = Math.max(0, k.speed + DECEL * dt);
    }
    if (offroad && k.speed > OFFROAD_LIMIT && k.boost <= 0) {
      k.speed = Math.max(OFFROAD_LIMIT, k.speed + OFFROAD_DECEL * dt);
      if (this.rng() < 0.8) this.spawnParticle('dust', k.z, k.offset);
    }
    if (input.brake && k.speed > 0.5 * MAX_SPEED && this.rng() < 0.5) {
      this.spawnParticle('smoke', k.z, k.offset);
    }
  }

  driveAI(dt, k) {
    const seg = this.segmentAt(k.z);
    const ahead = this.segmentAt(k.z + SEG_LEN * 7);
    const curve = Math.max(Math.abs(seg.curve), Math.abs(ahead.curve) * 0.85);
    const curveSlow = 1 - Math.min(0.34, curve * 0.045);
    const gapSegs = (this.player.progress - k.progress) / SEG_LEN;
    const rubber = clamp(1 + gapSegs * 0.0016, 0.93, 1.07);
    let target = MAX_SPEED * k.skill * curveSlow * rubber;
    if (k.boost > 0) target = BOOST_SPEED * 0.97;
    if (k.spin > 0) target = 0;
    if (k.speed < target) k.speed = Math.min(target, k.speed + ACCEL * dt);
    else k.speed = Math.max(target, k.speed + BRAKE * 0.7 * dt);
    if (k.boost > 0 && this.rng() < 0.7) this.spawnParticle('flame', k.z - SEG_LEN * 0.4, k.offset);

    // Racing line: home offset, gentle wander, lean into the bend.
    k.wander += dt * 0.35;
    let line = k.home + Math.sin(k.wander + k.idx * 1.7) * 0.16 - seg.curve * 0.055;
    // Dodge ink slicks just ahead.
    for (let s = 1; s <= 4; s++) {
      const check = this.segmentAt(k.z + SEG_LEN * s);
      for (const slick of check.slicks) {
        if (Math.abs(slick.offset - k.offset) < 0.5) {
          line = slick.offset + (k.offset >= slick.offset ? 0.72 : -0.72);
        }
      }
    }
    // Avoid driving straight through a kart ahead.
    for (const o of this.karts) {
      if (o === k) continue;
      const dz = o.progress - k.progress;
      if (dz > 0 && dz < SEG_LEN * 1.6 && Math.abs(o.offset - k.offset) < 0.42) {
        line = o.offset + (k.offset >= o.offset ? 0.62 : -0.62);
        if (k.speed > o.speed + 400) k.speed = Math.max(o.speed, k.speed - ACCEL * 0.8 * dt);
      }
    }
    const steer = clamp((clamp(line, -0.92, 0.92) - k.offset) * 2.2, -1, 1);
    k.steerVis += (steer - k.steerVis) * Math.min(1, dt * 6);
    k.offset = clamp(k.offset + steer * STEER * 0.72 * dt * clamp(k.speed / MAX_SPEED * 1.6, 0, 1.1), -0.92, 0.92);
    k.offset -= seg.curve * (k.speed / MAX_SPEED) * CENTRIFUGAL * dt * 0.3;
    k.offset = clamp(k.offset, -0.98, 0.98);

    if (k.item && k.spin <= 0) {
      k.itemTimer -= dt;
      if (k.itemTimer <= 0) {
        this.useItem(k);
        k.itemTimer = 5 + this.rng() * 7;
      }
    }
  }

  advance(dt, k) {
    if (k.boost > 0) k.boost = Math.max(0, k.boost - dt);
    if (k.shield > 0) k.shield = Math.max(0, k.shield - dt);
    if (k.spin > 0) k.spin = Math.max(0, k.spin - dt);
    const oldZ = k.z;
    k.z = wrapZ(k.z + k.speed * dt, this.trackLength);

    // Half-lap checkpoint, then the line. The grid starts past half with
    // lap 0, so the first crossing begins lap 1.
    const half = this.trackLength / 2;
    if (oldZ < half && k.z >= half && k.z - oldZ < this.trackLength / 2) k.crossedHalf = true;
    if (k.z < oldZ && k.speed > 0) {
      if (k.crossedHalf && !k.finished) {
        k.crossedHalf = false;
        if (k.lap >= 1) {
          const lapTime = this.raceTime - k.lapStart;
          if (lapTime > 20) {
            k.lastLap = lapTime;
            if (k.bestLap == null || lapTime < k.bestLap) k.bestLap = lapTime;
          }
        }
        k.lap += 1;
        k.lapStart = this.raceTime;
        if (k.lap > LAPS) {
          k.finished = true;
          k.finishTime = this.raceTime;
          if (k.isPlayer) this.finishRace();
        } else if (k.isPlayer && this.phase === 'racing') {
          this.say(k.lap === LAPS ? '🏁 FINAL LAP!' : `Lap ${k.lap} of ${LAPS}`, 2.2);
          this.events.push({ type: 'lap', player: true });
        }
      }
    }
  }

  finishRace() {
    this.phase = 'finished';
    this.updateProgress();
    this.updatePlaces();
    for (let i = 0; i < 90; i++) {
      this.spawnParticle('confetti', this.player.z + this.rng() * SEG_LEN * 3,
        this.player.offset + (this.rng() - 0.5) * 1.6,
        { y: 0.55 + this.rng() * 0.75, vy: -0.15, life: 2.6 + this.rng() * 1.6, size: 0.35 + this.rng() * 0.4 });
    }
    this.events.push({ type: 'finish', player: true, place: this.player.place });
  }

  afterMove(dt) {
    this.updateProgress();
    this.updatePlaces();
    this.collideKarts();
    for (const k of this.karts) this.checkPickups(k);
    this.updateRockets(dt);
    // Camera follows the player; sky and hills parallax with the bend.
    this.position = wrapZ(this.player.z - PLAYER_Z, this.trackLength);
    const seg = this.segmentAt(this.player.z);
    const speedPct = this.player.speed / MAX_SPEED;
    this.skyOff += seg.curve * speedPct * dt * 0.012;
    this.hillOff += seg.curve * speedPct * dt * 0.03;
  }

  collideKarts() {
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i], b = this.karts[j];
        const dz = Math.abs(a.progress - b.progress);
        if (dz < SEG_LEN * 0.55 && Math.abs(a.offset - b.offset) < 0.4) {
          const push = (0.4 - Math.abs(a.offset - b.offset)) * 0.5 + 0.01;
          const dir = a.offset <= b.offset ? 1 : -1;
          a.offset = clamp(a.offset - dir * push, -2.6, 2.6);
          b.offset = clamp(b.offset + dir * push, -2.6, 2.6);
          const slower = a.speed < b.speed ? a : b;
          const faster = slower === a ? b : a;
          faster.speed = Math.max(slower.speed, faster.speed - ACCEL * 0.06);
          if (a.isPlayer || b.isPlayer) this.shake = Math.max(this.shake, 0.18);
        }
      }
    }
  }

  checkPickups(k) {
    if (k.finished) return;
    // Always the kart's own segment, never the camera segment.
    const seg = this.segmentAt(k.z);
    if (!k.item) {
      for (const orb of seg.orbs) {
        if (orb.taken > this.raceTime) continue;
        if (Math.abs(orb.offset - k.offset) < 0.34 && k.speed > 600) {
          orb.taken = this.raceTime + 7;
          k.item = this.drawItem(k);
          k.itemTimer = 5 + this.rng() * 7;
          this.burst(k, 'spark', 10);
          this.events.push({ type: 'pickup', player: k.isPlayer, item: k.item });
          if (k.isPlayer) this.say(`✨ Got ${k.item === 'rocket' ? '🚀 Lantern Rocket' : 'an item'} — SPACE to use`, 2);
          break;
        }
      }
    }
    for (let i = seg.slicks.length - 1; i >= 0; i--) {
      const slick = seg.slicks[i];
      if (slick.owner === k.idx && this.raceTime - slick.born < 2.5) continue;
      if (Math.abs(slick.offset - k.offset) < 0.36 && k.speed > 600 && k.spin <= 0) {
        seg.slicks.splice(i, 1);
        this.hitKart(k, 'slick');
      }
    }
  }

  updateRockets(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      const target = r.target >= 0 ? this.karts[r.target] : null;
      if (target) r.offset += clamp(target.offset - r.offset, -1, 1) * dt * 2.4;
      r.z = wrapZ(r.z + r.speed * dt, this.trackLength);
      if (this.rng() < 0.9) this.spawnParticle('trail', r.z, r.offset, { life: 0.4, size: 0.45 });
      let dead = r.life <= 0;
      if (target && !target.finished) {
        const dz = target.progress - ((Math.min(this.karts[r.owner].lap, LAPS) - 1) * this.trackLength + r.z);
        const wrappedDz = ((target.z - r.z) % this.trackLength + this.trackLength) % this.trackLength;
        if ((wrappedDz < SEG_LEN * 0.7 || dz < SEG_LEN * 0.7 && dz > -SEG_LEN)
          && Math.abs(target.offset - r.offset) < 0.45) {
          this.hitKart(target, 'rocket');
          this.burst(target, 'flame', 14);
          dead = true;
        }
      }
      if (dead) this.rockets.splice(i, 1);
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) { this.particles.splice(i, 1); continue; }
      if (p.kind === 'confetti') {
        p.y = Math.max(0, p.y - dt * 0.32);
        p.offset += Math.sin((p.age + p.hue) * 6) * dt * 0.25;
      } else {
        p.y += p.vy * dt * 0.55;
        p.offset += p.vx * dt * 0.4;
      }
    }
  }

  state() {
    const k = this.player;
    return {
      phase: this.phase,
      place: k.place,
      lap: clamp(k.lap, 1, LAPS),
      speedKmh: Math.round(k.speed / MAX_SPEED * 186),
      raceTime: Math.round(this.raceTime * 10) / 10,
      finished: k.finished,
      item: k.item,
      order: (this.order || this.karts).map((o) => o.name),
    };
  }
}
