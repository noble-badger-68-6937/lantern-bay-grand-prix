// Entry point: input, fixed-step loop, demo poses and the playtest hook.
import { SEG_LEN, MAX_SPEED, clamp } from './config.js';
import { Race } from './race.js';
import { Renderer } from './render.js';
import { makeSprites } from './sprites.js';
import { drawHud } from './hud.js';
import { AudioEngine } from './audio.js';
import { wrapZ } from './track.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = new Race();
const renderer = new Renderer(canvas, makeSprites());
const audio = new AudioEngine();
const shot = new URLSearchParams(location.search).get('shot');

const keys = new Set();
let buttons = [];
let mouse = { down: false, x: 0 };
let lastLights = 0;
let statusTimer = 0;

function start() {
  audio.ensure();
  race.startRace();
  lastLights = 0;
}

function currentInput() {
  let steer = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
  if (mouse.down && steer === 0) {
    steer = clamp((mouse.x - canvas.width / 2) / (canvas.width * 0.32), -1, 1);
  }
  return {
    steer,
    throttle: keys.has('ArrowUp') || keys.has('KeyW') || mouse.down,
    brake: keys.has('ArrowDown') || keys.has('KeyS'),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };
}

// Autopilot drives the racing line, drifts hard bends and spends items.
function autopilotInput() {
  const k = race.player;
  const ahead = race.segmentAt(k.z + SEG_LEN * 6);
  const target = clamp(-ahead.curve * 0.06, -0.62, 0.62);
  const steer = clamp((target - k.offset) * 2.4, -1, 1);
  const hardBend = Math.abs(ahead.curve) > 4.6;
  return {
    steer,
    throttle: !(hardBend && k.speed > MAX_SPEED * 0.88),
    brake: hardBend && k.speed > MAX_SPEED * 0.95,
    drift: Math.abs(ahead.curve) > 3.4 && Math.abs(steer) > 0.3,
  };
}

function drainEvents() {
  for (const e of race.events.splice(0)) {
    if (!e.player) continue;
    if (e.type === 'pickup') audio.cue('pickup');
    else if (e.type === 'finish') audio.cue('finish');
    else audio.cue(e.type);
  }
}

function step(seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    race.update(1 / 60, autopilotInput());
    drainEvents();
  }
  return race.state();
}

function autopilot(seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    if (race.phase === 'racing' && race.player.item && i % 150 === 75) {
      race.useItem(race.player);
    }
    race.update(1 / 60, autopilotInput());
    drainEvents();
    if (race.phase === 'finished') break;
  }
  return race.state();
}

// ---- Demo poses for screenshots: frozen frames of the real game ----
function placeKart(k, seg, offset, speedFrac, lap) {
  k.z = wrapZ(seg * SEG_LEN, race.trackLength);
  k.offset = offset;
  k.speed = speedFrac * MAX_SPEED;
  if (lap != null) k.lap = lap;
  k.steerVis = 0;
}
function freeze(recomputeProgress = true) {
  race.position = wrapZ(race.player.z - 1150 * 0.84, race.trackLength);
  if (recomputeProgress) race.updateProgress();
  race.updatePlaces();
}
function byName(name) { return race.karts.find((k) => k.name === name); }

function poseCover() {
  race.startRace();
  race.phase = 'racing';
  race.raceTime = 38.4;
  for (const k of race.karts) { k.lap = 2; k.crossedHalf = false; }
  placeKart(byName('Mika'), 34, -0.38, 0.97, 2);
  placeKart(byName('Juno'), 32, 0.34, 0.96, 2);
  placeKart(race.player, 29, -0.18, 1.0, 2);
  placeKart(byName('Sable'), 28, 0.52, 0.94, 2);
  placeKart(byName('Pesto'), 25, -0.55, 0.93, 2);
  placeKart(byName('Bram'), 22, 0.28, 0.92, 2);
  placeKart(byName('Tiko'), 19, -0.3, 0.9, 2);
  placeKart(byName('Wren'), 16, 0.48, 0.89, 2);
  const p = race.player;
  p.boost = 1.2;
  p.item = 'turbo';
  p.steerVis = -0.4;
  p.lastLap = 24.2;
  p.bestLap = 23.8;
  for (let i = 0; i < 26; i++) race.spawnParticle('flame', p.z - SEG_LEN * (0.4 + i * 0.05), p.offset);
  for (let i = 0; i < 10; i++) race.spawnParticle('smoke', p.z - SEG_LEN * (0.6 + i * 0.09), p.offset);
  race.say('Lap 2 of 3 — hunting Juno!', 99);
  freeze();
}

function poseGrid() {
  race.startRace();
  race.phase = 'countdown';
  race.countdown = 1.8;
  const N = race.segments.length;
  placeKart(byName('Mika'), 1, -0.46, 0, 0);
  placeKart(byName('Juno'), 1, 0.46, 0, 0);
  placeKart(byName('Sable'), N - 2, -0.5, 0, 0);
  placeKart(byName('Pesto'), N - 2, 0.55, 0, 0);
  placeKart(byName('Bram'), N - 11, -0.42, 0, 0);
  placeKart(byName('Tiko'), N - 13, 0.42, 0, 0);
  placeKart(byName('Wren'), N - 15, -0.42, 0, 0);
  byName('Mika').progress = 400;
  byName('Juno').progress = 380;
  race.player.progress = 300;
  byName('Sable').progress = 200;
  byName('Pesto').progress = 180;
  byName('Bram').progress = 120;
  byName('Tiko').progress = 80;
  byName('Wren').progress = 40;
  race.message = '';
  race.messageT = 0;
  freeze(false);
}

function poseItem() {
  race.startRace();
  race.phase = 'racing';
  race.raceTime = 31.5;
  for (const k of race.karts) { k.lap = 2; k.crossedHalf = false; }
  placeKart(byName('Mika'), 239, 0.3, 0.55, 2);
  byName('Mika').spin = 1.1;
  placeKart(race.player, 231, -0.22, 0.92, 2);
  placeKart(byName('Juno'), 229, 0.42, 0.94, 2);
  placeKart(byName('Sable'), 226, -0.5, 0.93, 2);
  placeKart(byName('Pesto'), 223, 0.18, 0.92, 2);
  placeKart(byName('Bram'), 220, -0.34, 0.91, 2);
  placeKart(byName('Tiko'), 217, 0.55, 0.9, 2);
  placeKart(byName('Wren'), 214, -0.12, 0.89, 2);
  race.player.item = 'rocket';
  race.player.shield = 6;
  race.player.lastLap = 24.6;
  race.player.bestLap = 24.1;
  race.segments[237].slicks.push({ offset: 0.3, owner: 3, born: 0 });
  for (let i = 0; i < 16; i++) {
    race.spawnParticle('spark', byName('Mika').z + (i - 8) * 40, 0.3);
  }
  race.say('🚀 Lantern Rocket — press SPACE!', 99);
  freeze();
}

function poseFinish() {
  race.startRace();
  race.phase = 'finished';
  race.raceTime = 74.8;
  const N = race.segments.length;
  const L = race.trackLength;
  placeKart(race.player, 1, -0.12, 0.55, 4);
  placeKart(byName('Juno'), 1, 0.58, 0.5, 4);
  placeKart(byName('Sable'), 0, -0.62, 0.45, 4);
  placeKart(byName('Mika'), N - 4, 0.3, 0.9, 3);
  placeKart(byName('Pesto'), N - 8, -0.4, 0.89, 3);
  placeKart(byName('Bram'), N - 12, 0.5, 0.88, 3);
  placeKart(byName('Tiko'), N - 16, -0.2, 0.87, 3);
  placeKart(byName('Wren'), N - 21, 0.36, 0.86, 3);
  for (const [name, finishTime] of [['You', 74.8], ['Juno', 75.4], ['Sable', 76.1]]) {
    const k = byName(name);
    k.finished = true;
    k.finishTime = finishTime;
  }
  race.player.bestLap = 23.9;
  race.player.lastLap = 24.1;
  race.player.progress = 3 * L;
  byName('Juno').progress = 3 * L - 120;
  byName('Sable').progress = 3 * L - 240;
  for (const name of ['Mika', 'Pesto', 'Bram', 'Tiko', 'Wren']) {
    const k = byName(name);
    k.progress = 2 * L + k.z;
  }
  for (let i = 0; i < 110; i++) {
    race.spawnParticle('confetti', race.player.z + race.rng() * SEG_LEN * 4,
      race.player.offset + (race.rng() - 0.5) * 2.2,
      { y: 0.55 + race.rng() * 0.75, vy: -0.15, life: 9, size: 0.35 + race.rng() * 0.4 });
  }
  race.message = '';
  race.messageT = 0;
  freeze(false);
}

const POSES = { cover: poseCover, grid: poseGrid, item: poseItem, finish: poseFinish };
if (shot && POSES[shot]) POSES[shot]();
if (shot === 'title') {
  race.phase = 'title';
  race.position = wrapZ(race.player.z - 1150 * 0.84, race.trackLength);
}

// ---- Input ----
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  audio.ensure();
  if (e.repeat) { keys.add(e.code); return; }
  keys.add(e.code);
  if (e.code === 'Enter' && (race.phase === 'title' || race.phase === 'finished')) start();
  else if ((e.code === 'KeyP' || e.code === 'Escape') && race.phase === 'racing') race.phase = 'paused';
  else if ((e.code === 'KeyP' || e.code === 'Escape') && race.phase === 'paused') race.phase = 'racing';
  else if (e.code === 'KeyR' && race.phase !== 'title') start();
  else if (e.code === 'KeyM') audio.toggleMute();
  else if (['Space', 'KeyX', 'KeyE'].includes(e.code) && race.phase === 'racing') race.useItem(race.player);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * canvas.width,
    y: (e.clientY - rect.top) / rect.height * canvas.height,
  };
}
canvas.addEventListener('mousemove', (e) => { mouse.x = canvasPoint(e).x; });
canvas.addEventListener('mousedown', (e) => {
  audio.ensure();
  const p = canvasPoint(e);
  mouse.x = p.x;
  const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit && hit.action === 'start') { start(); return; }
  mouse.down = true;
  if (race.phase === 'racing') race.useItem(race.player);
});
window.addEventListener('mouseup', () => { mouse.down = false; });
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  audio.ensure();
  const p = canvasPoint(e.touches[0]);
  mouse.x = p.x;
  const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit && hit.action === 'start') { start(); return; }
  mouse.down = true;
}, { passive: false });
canvas.addEventListener('touchmove', (e) => { mouse.x = canvasPoint(e.touches[0]).x; }, { passive: true });
canvas.addEventListener('touchend', () => { mouse.down = false; });

// ---- Main loop: fixed 1/60 steps, render every animation frame ----
let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot) {
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      race.update(1 / 60, currentInput());
      accumulator -= 1 / 60;
    }
    drainEvents();
    // Countdown light beeps on each new light.
    if (race.phase === 'countdown') {
      const elapsed = 3.6 - race.countdown;
      const lights = elapsed > 2.6 ? 3 : elapsed > 1.6 ? 2 : elapsed > 0.6 ? 1 : 0;
      if (lights > lastLights) { lastLights = lights; audio.cue('beep'); }
    }
    audio.update(race.player.speed / MAX_SPEED, race.player.drifting,
      race.phase === 'racing' || race.phase === 'finished');
    statusTimer -= dt;
    if (statusTimer <= 0) {
      statusTimer = 0.5;
      const s = race.state();
      status.textContent = `${s.phase}, place ${s.place}, lap ${s.lap} of 3, ${s.speedKmh} km/h`;
    }
  }
  renderer.draw(race, shot ? 0.016 : dt);
  buttons = drawHud(renderer.ctx, canvas.width, canvas.height, race, renderer.time);
}
requestAnimationFrame(frame);

window.__kart = { race, start, autopilot, state: () => race.state(), step };
