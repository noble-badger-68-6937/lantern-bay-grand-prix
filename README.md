# Lantern Bay Grand Prix

![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/noble-badger-68-6937/lantern-bay-grand-prix/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/noble-badger-68-6937/lantern-bay-grand-prix/reward.svg)

An entry for [Make the best kart racer game](https://make.fun/c/best-kart-racer-game-20261222-1600) on make.fun.

Eight karts, three laps round a lagoon causeway at sunset: palm trees,
glowing paper lanterns, grandstands, a lighthouse hairpin, hot-air
balloons and the sea on both sides of the asphalt. Start 4th on the grid
under the gantry, fight through Mika, Juno, Sable and the rest, grab the
floating lantern orbs for a **🌶 Chili Turbo**, **🫧 Bubble Shield**,
**🖤 Ink Slick** or homing **🚀 Lantern Rocket**, drift the bends to
charge a boost, and cross the chequered line first.

## How to play

- Press **Enter** (or click **START RACE**) for the countdown lights.
- **3 laps** against 7 rivals with rubber-band AI, name tags, a live
  standings tower and a circuit minimap.
- Lantern orbs hand out items; trailing karts draw stronger ones.
  Shields block one hit, slicks spin whoever touches them, rockets home
  on the kart ahead.
- Hold **Shift** through a bend to drift — release for a boost, hold
  longer for a super boost. Sand and grass slow you down.
- Full results table at the finish, with lap times and gaps.

## Controls

| Input | Action |
| --- | --- |
| ↑ ↓ ← → or W A S D | accelerate / brake / steer |
| Shift (hold) | drift — release for boost |
| Space / X / E, or click | use item |
| Mouse | steer (offset from centre); hold to accelerate |
| P or Esc | pause |
| R | restart |
| M | mute |
| Enter | start / race again |

The HUD shows position, lap counter, race clock with last/best laps,
standings, minimap, item slot, drift charge and a speedometer. Sound is
synthesized WebAudio: engine, drift screech, item chimes, countdown
beeps and a finish fanfare. No assets, no library, no network; the race
is deterministic and seeded, and all art is procedural canvas.

## Run it

```sh
node serve.ts            # then open http://localhost:8080
```

Build the submission dossier (copies `game/` and `screenshots/` out and
writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/config.js` (constants, racers, items),
`track.js` (causeway circuit, scenery, orbs), `sprites.js` (painted
karts and roadside art), `race.js` (physics, AI, items, laps),
`render.js` (pseudo-3D renderer), `hud.js` (HUD and screens),
`audio.js` (WebAudio), `main.js` (input, loop, demo-shot poses).
Screenshots live in `screenshots/`, taken from the
`?shot=cover|grid|item|finish` poses listed in `shots.json`.
