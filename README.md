# 🏮 Lantern Bay Grand Prix

[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/noble-badger-68-6937/lantern-bay-grand-prix/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/noble-badger-68-6937/lantern-bay-grand-prix/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

A pseudo-3D kart racer at sunset on a lagoon causeway, entered in the
[make.fun best kart racer game competition](https://make.fun/c/best-kart-racer-game-20261222-1600)
([bounty page](https://make.fun/bounty/best-kart-racer-game-20261222-1600)).
Eight karts, three laps, glowing paper lanterns, palms, grandstands, a
lighthouse hairpin, hot-air balloons — and a chequered line to cross first.

![Cover screenshot](screenshots/1-cover.jpg)

## How to play

You start 4th on the grid against Mika, Pesto, Juno, Bram, Sable, Tiko and
Wren. Race three laps of the causeway circuit, drift through the bends to
charge a boost, and drive through floating lantern orbs (★) to pick up an
item:

- 🌶 **Chili Turbo** — a fiery 1.7 s boost
- 🫧 **Bubble Shield** — blocks one hit for 9 s
- 🖤 **Ink Slick** — dropped behind you; spins whoever touches it
- 🚀 **Lantern Rocket** — homes in on the kart ahead

Trailing karts draw stronger comeback items, and the rivals rubber-band, so
no lead is ever quite safe. First across the line after lap 3 wins.

## Controls

| Input | Action |
| --- | --- |
| ↑ / W | Accelerate (hold to rev on the grid) |
| ← → / A D | Steer |
| ↓ / S | Brake |
| Shift + steer | Drift — release to spend the charge as a boost |
| Space / X / E | Use item |
| Mouse hold + move | Throttle and steer; click uses the item |
| P / Esc | Pause |
| R | Restart race |
| M | Mute |
| Enter | Start / race again |

## Run it

No build step, no library, no assets, no network — plain static files:

```sh
node serve.ts          # then open http://localhost:8080
```

Hand the entry in (copies `game/` and `screenshots/` and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

Everything is painted and synthesised in code: sprites on offscreen
canvases, engine and effects with WebAudio.

- `game/index.html` — canvas shell
- `game/src/config.js` — constants, racers, items, palette, helpers
- `game/src/track.js` — projected-segment circuit, decoration, minimap spline
- `game/src/sprites.js` — all painted art: karts, palms, lanterns, gantry…
- `game/src/race.js` — grid, countdown, player physics, AI, items, laps
- `game/src/render.js` — sunset sky, road projection, world rendering
- `game/src/hud.js` — standings, minimap, item slot, title and results
- `game/src/audio.js` — WebAudio engine, drift noise and item cues
- `game/src/main.js` — input, fixed-step loop, screenshot poses
- `main.ts` — dossier hand-in, with the vendored `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game (cover, grid, item, finish)

## License

MIT — see [LICENSE](LICENSE).
