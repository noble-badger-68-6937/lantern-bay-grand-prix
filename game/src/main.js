// Lantern Bay Grand Prix — entry point: input (keyboard + mouse), the
// fixed-timestep loop, sound cues, demo-shot poses for screenshots and a
// small automation API used by the headless playtest.
import { SEG_LEN, MAX_SPEED, PLAYER_Z, clamp } from './config.js';
import { wrapZ } from './track.js';
import { Race } from './race.js';
import { buildSprites } from './sprites.js';
import { Renderer } from './render.js';
import { drawHud } from './hud.js';
import { AudioEngine } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = new Race();
const renderer = new Renderer(canvas, buildSprites());
const audio = new AudioEngine();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const keys = new Set();
let mouseSteer = null, mouseDown = false, buttons = [];
const input = { steer: 0, throttle: false, brake: false, drift: false, item: false };

function readInput() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  input.steer = (right ? 1 : 0) - (left ? 1 : 0);
  if (input.steer === 0 && mouseSteer !== null) input.steer = mouseSteer;
  input.throttle = keys.has('ArrowUp') || keys.has('KeyW') || mouseDown;
  input.brake = keys.has('ArrowDown') || keys.has('KeyS');
  input.drift = keys.has('ShiftLeft') || keys.has('ShiftRight');
  return input;
}

function startRace() {
  audio.ensure();
  race.startRace();
  status.textContent = 'Lantern Bay Grand Prix: on the grid, countdown running.';
}

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  audio.ensure();
  if (e.code === 'Enter' && (race.phase === 'title' || race.phase === 'finished')) startRace();
  if (e.code === 'KeyR' && race.phase !== 'title') startRace();
  if ((e.code === 'KeyP' || e.code === 'Escape') && (race.phase === 'racing' || race.phase === 'paused'))
    race.phase = race.phase === 'racing' ? 'paused' : 'racing';
  if (e.code === 'KeyM') { audio.setMuted(!audio.muted); race.say(audio.muted ? '🔇 muted' : '🔊 sound on', 1); }
  if ((e.code === 'Space' || e.code === 'KeyX' || e.code === 'KeyE') && race.phase === 'racing') input.item = true;
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouseSteer = clamp(((e.clientX - r.left) / r.width - 0.5) * 2.6, -1, 1);
});
canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  const r = canvas.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  const hit = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (hit && hit.action === 'start') { startRace(); return; }
  mouseDown = true;
  if (race.phase === 'racing') input.item = true;
});
addEventListener('pointerup', () => { mouseDown = false; });
addEventListener('resize', () => renderer.resize());
renderer.resize();

// Sound cues driven by race events and state edges.
let lastLit = 0, lastLap = 1, lastItem = null;
function audioCues() {
  const p = race.player;
  if (race.phase === 'countdown') {
    const lit = race.countdown > 2.4 ? 1 : race.countdown > 1.2 ? 2 : 3;
    if (lit !== lastLit) { lastLit = lit; audio.beep(false); }
  }
  if (race.phase === 'racing' && lastLit === 3) { lastLit = 0; audio.beep(true); }
  if (p.lap !== lastLap) { lastLap = p.lap; if (p.lap > 1) audio.lap(p.lap >= 3); }
  if (p.item && p.item !== lastItem) audio.pickup();
  lastItem = p.item;
  for (const ev of race.events.splice(0)) {
    if (ev.type === 'item' && ev.by === 0)
      ({ turbo: () => audio.boost(), shield: () => audio.shield(),
         slick: () => audio.slick(), rocket: () => audio.rocket() })[ev.item]?.();
    if (ev.type === 'spin' && ev.by === 0) audio.spin();
    if (ev.type === 'finish') audio.fanfare(ev.place === 1);
  }
  audio.engine(p.speed / MAX_SPEED, race.phase === 'racing', p.drift !== 0);
}

// --- deterministic demo poses for the entry screenshots ---
function placeKart(k, segIdx, offset, speedFrac = 0.92) {
  const L = race.track.trackLength;
  k.z = wrapZ(race.track, segIdx * SEG_LEN);
  k.offset = offset;
  k.speed = MAX_SPEED * speedFrac;
  k.progress = (Math.min(k.lap, 3) - 1) * L + k.z;
}
function freeze() {
  race.position = wrapZ(race.track, race.player.z - PLAYER_Z);
  race.updatePlaces();
}
function poseCover() {
  race.startRace(); race.phase = 'racing'; race.raceTime = 38.4; race.time = 40;
  for (const k of race.karts) { k.lap = 2; k.crossedHalf = true; }
  placeKart(race.karts[1], 34, -0.38, 0.94);              // Mika leads
  placeKart(race.karts[3], 32, 0.34, 0.93);               // Juno second
  placeKart(race.player, 29, -0.18, 1.0);                 // you, boosting at the orbs
  placeKart(race.karts[5], 28, 0.52, 0.92);               // Sable alongside
  placeKart(race.karts[2], 25, -0.62, 0.9);
  placeKart(race.karts[4], 22, 0.1, 0.89);
  placeKart(race.karts[6], 19, -0.3, 0.87);
  placeKart(race.karts[7], 16, 0.44, 0.85);
  race.player.boost = 1.2; race.player.item = 'turbo';
  race.player.steerVis = -0.4; race.player.lastLap = 24.2; race.player.bestLap = 23.8;
  for (let i = 0; i < 26; i++) race.flames(race.player);
  for (let i = 0; i < 10; i++) race.smoke(race.karts[5]);
  race.say('Lap 2 of 3 — hunting Juno!', 3);
  freeze();
}
function poseGrid() {
  race.startRace(); race.countdown = 1.8; race.time = 12;
  const N = race.track.segments.length;
  // Two visible rows ahead of the player under the gantry, lights lit.
  placeKart(race.karts[1], 1, -0.46, 0);                   // Mika, pole
  placeKart(race.karts[3], 1, 0.46, 0);                    // Juno
  placeKart(race.karts[5], N - 2, -0.5, 0);                // Sable, row two
  placeKart(race.karts[2], N - 2, 0.55, 0);                // Pesto
  for (const k of race.karts) k.speed = 0;
  race.karts[1].progress = 400; race.karts[3].progress = 380;
  race.player.progress = 300; race.karts[5].progress = 200;
  race.karts[2].progress = 180; race.karts[4].progress = 120;
  race.karts[6].progress = 80; race.karts[7].progress = 40;
  freeze();
}
function poseItem() {
  race.startRace(); race.phase = 'racing'; race.raceTime = 31.5; race.time = 33;
  for (const k of race.karts) { k.lap = 2; k.crossedHalf = true; }
  placeKart(race.karts[1], 239, 0.3, 0.55);               // Mika spinning ahead
  race.karts[1].spin = 1.1;
  placeKart(race.player, 231, -0.22, 0.95);               // orb row at 235 ahead
  placeKart(race.karts[3], 229, 0.48, 0.93);
  placeKart(race.karts[5], 226, -0.58, 0.91);
  placeKart(race.karts[2], 223, 0.05, 0.9);
  placeKart(race.karts[4], 220, -0.35, 0.88);
  placeKart(race.karts[6], 217, 0.6, 0.86);
  placeKart(race.karts[7], 214, -0.1, 0.84);
  race.player.item = 'rocket'; race.player.shield = 6;
  race.player.steerVis = 0.3;
  const slickSeg = race.segmentAt(237 * SEG_LEN);
  slickSeg.slicks.push({ offset: 0.3, owner: 0, born: 0 });
  for (let i = 0; i < 16; i++) race.sparkle(race.player);
  race.say('🚀 Lantern Rocket — press SPACE!', 3);
  freeze();
}
function poseFinish() {
  race.startRace(); race.phase = 'finished'; race.raceTime = 74.8; race.time = 60;
  const N = race.track.segments.length;
  for (const k of race.karts) { k.lap = 3; k.crossedHalf = true; }
  placeKart(race.player, 1, -0.12, 0.8);                  // just across the line
  race.player.finished = true; race.player.finishTime = 74.8;
  race.player.bestLap = 23.9; race.player.lastLap = 24.1;
  race.player.progress = 3 * race.track.trackLength;
  placeKart(race.karts[3], 1, 0.58, 0.9);                 // Juno right behind
  placeKart(race.karts[5], 0, -0.62, 0.88);               // Sable on the line
  race.karts[3].finished = true; race.karts[3].finishTime = 75.4;
  race.karts[5].finished = true; race.karts[5].finishTime = 76.1;
  placeKart(race.karts[1], N - 4, 0.25, 0.87);
  placeKart(race.karts[2], N - 8, -0.45, 0.86);
  placeKart(race.karts[4], N - 12, 0.5, 0.85);
  placeKart(race.karts[6], N - 16, -0.2, 0.83);
  placeKart(race.karts[7], N - 21, 0.35, 0.81);
  for (let i = 0; i < 110; i++) race.confetti();
  race.say('', 0);
  freeze();
}
const POSES = { cover: poseCover, grid: poseGrid, item: poseItem, finish: poseFinish,
  title: () => { race.reset(); race.time = 8; freeze(); } };
if (shot && POSES[shot]) POSES[shot]();
else { race.reset(); freeze(); }

// Automation API for the headless playtest (also handy in devtools).
function autopilot(maxSeconds = 420) {
  const dt = 1 / 60;
  for (let t = 0; t < maxSeconds && race.phase !== 'finished'; t += dt) {
    const seg = race.playerSegment();
    const ahead = race.segmentAt(race.player.z + SEG_LEN * 6);
    const target = clamp(-ahead.curve * 0.06, -0.62, 0.62);
    const inp = {
      steer: clamp((target - race.player.offset) * 2.2, -1, 1),
      throttle: true, brake: Math.abs(ahead.curve) > 5 && race.player.speed > MAX_SPEED * 0.82,
      drift: Math.abs(seg.curve) > 3.4 && race.player.speed > MAX_SPEED * 0.55,
      item: !!race.player.item && race.rng() < 0.02,
    };
    race.update(dt, inp);
  }
  return race.state();
}
window.__kart = {
  race, start: startRace, autopilot,
  state: () => race.state(),
  step: (seconds, inp = {}) => {
    for (let t = 0; t < seconds; t += 1 / 60)
      race.update(1 / 60, { steer: 0, throttle: true, brake: false, drift: false, item: false, ...inp });
    return race.state();
  },
};

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!shot) {
    acc += dt;
    while (acc >= 1 / 60) {
      if (race.phase !== 'paused') race.update(1 / 60, readInput());
      acc -= 1 / 60;
    }
    audioCues();
  }
  renderer.draw(race, shot ? 0 : dt);
  buttons = drawHud(renderer.g, renderer.w, renderer.h, race) || [];
}
requestAnimationFrame(frame);
