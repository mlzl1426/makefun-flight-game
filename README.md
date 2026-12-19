# RINGFIRE SKYRUN — x8 ring-chain, throttle-stall discipline, 12 missions, cargo drops, storm landings

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/mlzl1426/makefun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/mlzl1426/makefun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A complete browser flight game over one recognisable valley: a river, a town with a clock tower, ridge wind turbines, and runway 09. Thread target rings fast enough to keep the chain multiplier burning up to **x8**, while managing the decisions that make a sortie: full throttle overheats the engine, slow-and-nose-high stalls the wing, fuel is finite, and every mission ends with a landing you have to grease yourself.

## 12 missions, different goals

- ◎ **Ring courses** — dawn school, canyon chain, mountain gates, windmill slalom, fuel-miser glide, championship circuit
- ▣ **Cargo drops** — parachute crates onto orange pads, scored by accuracy
- 🛬 **Landings** — first solo and a night strip lit by approach lights
- ⚡ **Storm runs** — gusting crosswind, rain and lightning, ending in a tempest landing

Each mission changes light (dawn / day / dusk / storm / night), wind, fuel budget and time limit. Best scores persist per mission.

## Controls

| Input | Action |
|---|---|
| W / S or mouse wheel | Throttle up / down |
| ← → or A / D | Bank and turn |
| ↑ / ↓ | Climb / dive |
| Hold mouse | Steer toward pointer |
| SPACE | Drop cargo crate |
| C | Chase ⇄ cockpit camera (lit gauge cluster) |
| P / R / M | Pause / restart / mission menu |
| X | Sound on/off |

HUD shows altitude, airspeed and heading in large type, plus throttle, fuel, engine heat, airframe, wind, a compass strip, a valley minimap and a target bearing arrow.

## Run it

Static files, no build step, no network requests. Serve `game/` with any static server and open `index.html` in desktop Chrome. Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` + `screenshots/` and writes `dossier.json` via `vendor/makefun-game.ts`.

## Source layout

- `game/src/missions.js` — the 12 sorties and five light palettes
- `game/src/world.js` — deterministic valley: terrain, river, town, runway, ring courses
- `game/src/flight-model.js` — throttle / stall / heat / fuel / landing physics
- `game/src/render3d.js` — chase-camera projection, terrain, town, runway, rings, weather
- `game/src/aircraft.js` — the hero aircraft and cockpit frame
- `game/src/hud.js` — instruments, compass, minimap, menus
- `game/src/audio.js` — procedural WebAudio engine and chimes
- `game/src/main.js` — objectives, input and the main loop

MIT licensed. Original art, names and code; no external assets.
