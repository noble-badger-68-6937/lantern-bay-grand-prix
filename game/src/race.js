// Race simulation: grid start with countdown lights, eight karts over
// three laps, drifting with a charge boost, lantern-orb items (turbo,
// shield, ink slick, homing rocket), rubber-banded rivals and results.
import {
  LAPS, FIELD, SEG_LEN, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL,
  OFFROAD_LIMIT, STEER, DRIFT_STEER, BOOST_SPEED, CENTRIFUGAL, PLAYER_Z,
  ITEM_KEYS, RACERS, clamp, overlap, makeRng,
} from './config.js';
import { buildTrack, findSegment, wrapZ } from './track.js';

const KART_W = 0.42;                    // kart width in road-half-widths

export class Race {
  constructor(seed = 20261222) {
    this.track = buildTrack();
    this.rng = makeRng(seed);
    this.reset();
  }

  reset() {
    this.phase = 'title';               // title | countdown | racing | paused | finished
    this.time = 0; this.raceTime = 0; this.countdown = 0; this.message = '';
    this.messageT = 0; this.shake = 0; this.flash = 0;
    this.particles = []; this.rockets = []; this.events = [];
    for (const seg of this.track.segments) {
      seg.slicks.length = 0;
      for (const orb of seg.orbs) orb.taken = 0;
    }
    this.karts = RACERS.map((r, i) => {
      // Staggered grid behind the line; the player starts 4th.
      const slot = [3, 0, 4, 1, 5, 2, 6, 7][i];
      const row = Math.floor(slot / 2), col = slot % 2;
      return {
        idx: i, racer: r, isPlayer: i === 0,
        z: this.track.trackLength - (row + 1) * SEG_LEN * 2.1,
        offset: col === 0 ? -0.42 : 0.42,
        speed: 0, lap: 0, progress: 0, place: slot + 1,  // lap 0 = on the grid
        item: null, shield: 0, boost: 0, spin: 0, drift: 0, driftCharge: 0,
        steerVis: 0, finished: false, finishTime: 0, bestLap: Infinity,
        lapStart: 0, lastLap: 0, crossedHalf: true, itemTimer: 4 + this.rng() * 6,
        wobble: this.rng() * 9,
      };
    });
    this.player = this.karts[0];
    for (const k of this.karts) k.progress = k.z - this.track.trackLength;
    this.position = wrapZ(this.track, this.player.z - PLAYER_Z);
    this.updatePlaces();
  }

  startRace() {
    this.reset();
    this.phase = 'countdown';
    this.countdown = 3.6;
  }

  segmentAt(z) { return findSegment(this.track, z); }
  playerSegment() { return this.segmentAt(this.position + PLAYER_Z); }

  update(dt, input) {
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    this.updateParticles(dt);
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.phase = 'racing'; this.raceTime = 0;
        for (const k of this.karts) k.lapStart = 0;
        this.say('GO! 🏁', 1.4);
      }
      return;
    }
    if (this.phase !== 'racing' && this.phase !== 'finished') return;
    if (this.phase === 'racing') this.raceTime += dt;
    this.drivePlayer(dt, input);
    for (const k of this.karts) if (!k.isPlayer) this.driveAI(dt, k);
    this.updateRockets(dt);
    this.collideKarts();
    this.updatePlaces();
    this.position = wrapZ(this.track, this.player.z - PLAYER_Z);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
  }

  say(text, secs = 2) { this.message = text; this.messageT = secs; }

  drivePlayer(dt, input) {
    const p = this.player, seg = this.playerSegment();
    const speedPct = p.speed / MAX_SPEED;
    const startZ = p.z;
    const dx = dt * (input.drift && p.speed > MAX_SPEED * 0.35 ? DRIFT_STEER : STEER)
      * (0.35 + 0.85 * Math.min(1, speedPct));
    p.steerVis = input.steer;
    if (p.spin > 0) { p.spin -= dt; p.speed = Math.max(0, p.speed - MAX_SPEED * dt * 1.4); }
    else {
      p.offset += dx * input.steer;
      p.offset -= dx * speedPct * seg.curve * CENTRIFUGAL * (input.drift ? 0.55 : 1);
      // Drift: hold Shift through a bend to charge, release for a boost.
      if (input.drift && Math.abs(input.steer) > 0.2 && p.speed > MAX_SPEED * 0.4) {
        p.drift = input.steer; p.driftCharge = Math.min(1.6, p.driftCharge + dt);
        this.smoke(p);
      } else {
        if (p.drift !== 0 && p.driftCharge > 0.45) {
          p.boost = Math.max(p.boost, 0.5 + p.driftCharge * 0.55);
          this.say(p.driftCharge > 1.1 ? 'SUPER DRIFT BOOST! 🔥' : 'Drift boost! 🔥', 1.2);
        }
        p.drift = 0; p.driftCharge = 0;
      }
      if (input.item) { input.item = false; this.useItem(p); }
    }
    p.offset = clamp(p.offset, -2.6, 2.6);
    const offroad = Math.abs(p.offset) > 1;
    if (p.boost > 0) { p.boost -= dt; p.speed += ACCEL * 1.7 * dt; this.flames(p); }
    else if (input.throttle) p.speed += ACCEL * dt;
    else if (input.brake) p.speed += BRAKE * dt;
    else p.speed += DECEL * dt;
    if (offroad && p.speed > OFFROAD_LIMIT) {
      p.speed += OFFROAD_DECEL * dt;
      if (p.speed > MAX_SPEED * 0.3 && this.rng() < 0.5) this.dust(p);
    }
    p.speed = clamp(p.speed, 0, p.boost > 0 ? BOOST_SPEED : MAX_SPEED);
    p.z = wrapZ(this.track, p.z + p.speed * dt);
    this.trackProgress(p, startZ);
    this.pickup(p, this.segmentAt(p.z));
    this.hitSlick(p, this.segmentAt(p.z));
  }

  driveAI(dt, k) {
    const seg = this.segmentAt(k.z);
    const startZ = k.z;
    if (k.spin > 0) {
      k.spin -= dt; k.speed = Math.max(0, k.speed - MAX_SPEED * dt * 1.5);
    } else {
      // Rubber banding keeps the pack honest but beatable.
      const gap = (this.player.progress - k.progress) / SEG_LEN;
      const band = clamp(1 + gap * 0.0016, 0.93, 1.07);
      const curveSlow = 1 - Math.min(0.34, Math.abs(seg.curve) * 0.045);
      let target = MAX_SPEED * k.racer.skill * curveSlow * band;
      if (k.boost > 0) { k.boost -= dt; target = BOOST_SPEED * 0.97; this.flames(k); }
      if (k.finished) target = MAX_SPEED * 0.55;
      k.speed += clamp(target - k.speed, -MAX_SPEED * dt, ACCEL * 1.0 * dt);
      // Racing line: lean into bends, wander a little, dodge slicks.
      let want = k.racer.home + Math.sin(this.time * 0.35 + k.wobble) * 0.22
        - seg.curve * 0.055;
      for (const s of seg.slicks) if (Math.abs(s.offset - k.offset) < 0.5) want = s.offset + (k.offset < s.offset ? -0.8 : 0.8);
      k.steerVis = clamp((want - k.offset) * 2, -1, 1);
      k.offset += clamp(want - k.offset, -dt * 1.5, dt * 1.5);
      k.offset = clamp(k.offset, -0.92, 0.92);
      k.itemTimer -= dt;
      if (k.item && k.itemTimer <= 0) { this.useItem(k); k.itemTimer = 5 + this.rng() * 7; }
    }
    k.z = wrapZ(this.track, k.z + k.speed * dt);
    this.trackProgress(k, startZ);
    this.pickup(k, seg);
    this.hitSlick(k, seg);
  }

  // Lap counting with a half-way checkpoint so reversing over the line
  // cannot farm laps.
  trackProgress(k, startZ) {
    const half = this.track.trackLength / 2;
    if (k.z > half && k.z < half + SEG_LEN * 4) k.crossedHalf = true;
    if (startZ > this.track.trackLength - SEG_LEN * 3 && k.z < SEG_LEN * 3 && k.crossedHalf) {
      k.crossedHalf = false;
      const lapTime = this.raceTime - k.lapStart;
      if (k.lap >= 1 && lapTime > 20) {
        k.lastLap = lapTime; k.bestLap = Math.min(k.bestLap, lapTime);
      }
      k.lapStart = this.raceTime;
      if (k.lap >= LAPS && !k.finished) {
        k.finished = true; k.finishTime = this.raceTime;
        if (k.isPlayer) this.finishRace();
      } else {
        k.lap += 1;
        if (k.isPlayer && this.phase === 'racing' && k.lap >= 2)
          this.say(k.lap >= LAPS ? 'FINAL LAP! 🏁' : `Lap ${k.lap} of ${LAPS}`, 1.8);
      }
    }
    k.progress = (Math.min(k.lap, LAPS) - 1) * this.track.trackLength
      + (k.finished ? this.track.trackLength : k.z)
      + (k.lap > LAPS ? this.track.trackLength : 0);
  }

  pickup(k, seg) {
    if (k.item || k.finished) return;
    for (const orb of seg.orbs) {
      if (orb.taken > this.time) continue;
      if (overlap(k.offset, KART_W, orb.offset, 0.34, 1.15)) {
        orb.taken = this.time + 6;
        // Trailing karts draw stronger items.
        const roll = this.rng() + (k.place > 5 ? 0.18 : 0);
        k.item = roll < 0.34 ? 'turbo' : roll < 0.58 ? 'shield' : roll < 0.8 ? 'slick' : 'rocket';
        if (k.isPlayer) this.say(`Got ${k.item === 'turbo' ? '🌶 Chili Turbo' : k.item === 'shield' ? '🫧 Bubble Shield' : k.item === 'slick' ? '🖤 Ink Slick' : '🚀 Lantern Rocket'} — press SPACE`, 2);
        this.sparkle(k);
        return;
      }
    }
  }

  useItem(k) {
    if (!k.item || k.spin > 0) return;
    const item = k.item; k.item = null;
    if (item === 'turbo') { k.boost = Math.max(k.boost, 1.7); if (k.isPlayer) this.say('🌶 CHILI TURBO!', 1.2); }
    if (item === 'shield') { k.shield = 9; if (k.isPlayer) this.say('🫧 Bubble Shield up!', 1.2); }
    if (item === 'slick') {
      const seg = this.segmentAt(wrapZ(this.track, k.z - SEG_LEN * 1.5));
      seg.slicks.push({ offset: k.offset, owner: k.idx, born: this.time });
      if (k.isPlayer) this.say('🖤 Ink Slick dropped!', 1.2);
    }
    if (item === 'rocket') {
      const ahead = this.karts.filter((o) => o !== k && !o.finished && o.progress > k.progress)
        .sort((a, b) => a.progress - b.progress)[0];
      this.rockets.push({ owner: k.idx, target: ahead ? ahead.idx : -1, z: k.z, offset: k.offset, speed: MAX_SPEED * 1.45 });
      if (k.isPlayer) this.say(ahead ? `🚀 Rocket away — hunting ${ahead.racer.name}!` : '🚀 Rocket away!', 1.4);
    }
    this.events?.push({ type: 'item', item, by: k.idx });
  }

  hitSlick(k, seg) {
    for (let i = seg.slicks.length - 1; i >= 0; i--) {
      const s = seg.slicks[i];
      if (s.owner === k.idx && this.time - s.born < 2.5) continue;
      if (overlap(k.offset, KART_W, s.offset, 0.4, 0.9)) {
        seg.slicks.splice(i, 1);
        this.strike(k, 'slick');
      }
    }
    if (k.shield > 0) k.shield -= 1 / 60;
  }

  strike(k, cause) {
    if (k.shield > 0) {
      k.shield = 0;
      if (k.isPlayer) this.say('🫧 Shield blocked it!', 1.4);
      this.sparkle(k);
      return;
    }
    k.spin = 1.5; k.boost = 0;
    if (k.isPlayer) { this.say(cause === 'rocket' ? '💥 Rocket hit! You spin out!' : '🖤 Ink slick! You spin out!', 1.8); this.shake = 1; }
    this.events?.push({ type: 'spin', by: k.idx, cause });
  }

  updateRockets(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const target = this.karts[r.target];
      r.z = wrapZ(this.track, r.z + r.speed * dt);
      if (target) r.offset += clamp(target.offset - r.offset, -dt * 2.4, dt * 2.4);
      this.particles.push({ kind: 'trail', z: r.z, offset: r.offset, life: 0.4, max: 0.4, vx: 0, vy: 0 });
      const dz = wrapZ(this.track, (target ? target.z : r.z) - r.z);
      if (target && dz < SEG_LEN * 0.8 && Math.abs(target.offset - r.offset) < 0.45) {
        this.strike(target, 'rocket');
        this.rockets.splice(i, 1);
      } else if (!target || dz > this.track.trackLength / 2) this.rockets.splice(i, 1);
    }
  }

  collideKarts() {
    for (let i = 0; i < FIELD; i++) for (let j = i + 1; j < FIELD; j++) {
      const a = this.karts[i], b = this.karts[j];
      const dz = Math.abs(wrapZ(this.track, a.z - b.z + this.track.trackLength / 2) - this.track.trackLength / 2);
      if (dz < SEG_LEN * 0.55 && overlap(a.offset, KART_W, b.offset, KART_W, 0.82)) {
        const push = (a.offset < b.offset ? -1 : 1) * 0.012;
        a.offset = clamp(a.offset + push, -2.6, 2.6);
        b.offset = clamp(b.offset - push, -2.6, 2.6);
        const slow = Math.min(a.speed, b.speed);
        if (a.speed > slow) a.speed = Math.max(slow, a.speed - MAX_SPEED * 0.012);
        if (b.speed > slow) b.speed = Math.max(slow, b.speed - MAX_SPEED * 0.012);
        if ((a.isPlayer || b.isPlayer) && Math.abs(a.speed - b.speed) > 800) this.shake = Math.max(this.shake, 0.35);
      }
    }
  }

  updatePlaces() {
    const order = [...this.karts].sort((a, b) =>
      (b.finished - a.finished) || (a.finishTime - b.finishTime) || (b.progress - a.progress));
    order.forEach((k, i) => { k.place = i + 1; });
    this.order = order;
  }

  finishRace() {
    this.phase = 'finished';
    this.updatePlaces();
    this.say(this.player.place === 1 ? '🏆 YOU WIN THE LANTERN BAY GP!' : `Finished ${this.player.place} of ${FIELD}`, 4);
    for (let i = 0; i < 90; i++) this.confetti();
    this.events?.push({ type: 'finish', place: this.player.place });
  }

  // --- particles (world-anchored, drawn by the renderer) ---
  smoke(k) { this.particles.push({ kind: 'smoke', z: k.z, offset: k.offset, life: 0.7, max: 0.7, vx: (this.rng() - 0.5) * 0.6, vy: 0.8 + this.rng() }); }
  dust(k) { this.particles.push({ kind: 'dust', z: k.z, offset: k.offset, life: 0.6, max: 0.6, vx: (this.rng() - 0.5), vy: 0.6 }); }
  flames(k) { this.particles.push({ kind: 'flame', z: k.z, offset: k.offset, life: 0.32, max: 0.32, vx: (this.rng() - 0.5) * 0.3, vy: 0.2 }); }
  sparkle(k) { for (let i = 0; i < 14; i++) this.particles.push({ kind: 'spark', z: k.z, offset: k.offset, life: 0.7, max: 0.7, vx: (this.rng() - 0.5) * 2.4, vy: 1 + this.rng() * 2 }); }
  confetti() {
    const p = this.player;
    this.particles.push({ kind: 'confetti', z: wrapZ(this.track, p.z + this.rng() * SEG_LEN * 6),
      offset: (this.rng() - 0.5) * 2.4, life: 2.6, max: 2.6, vx: (this.rng() - 0.5) * 0.8, vy: -0.4 - this.rng(),
      hue: (this.rng() * 360) | 0, y0: 0.55 + this.rng() * 0.75 });
  }
  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt; pt.offset += pt.vx * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
  }

  state() {
    const p = this.player;
    return {
      phase: this.phase, place: p.place, lap: clamp(p.lap, 1, LAPS), laps: LAPS,
      speedKmh: Math.round(p.speed * 186 / MAX_SPEED), item: p.item,
      raceTime: +this.raceTime.toFixed(2), finished: p.finished,
      order: this.order.map((k) => k.racer.name),
      segments: this.track.segments.length,
    };
  }
}
export { KART_W };
