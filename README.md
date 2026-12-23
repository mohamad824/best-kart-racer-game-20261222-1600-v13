# SOLARIS SKYLINE GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mohamad824/best-kart-racer-game-20261222-1600-v13/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mohamad824/best-kart-racer-game-20261222-1600-v13/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Take the fast line above the city in an original 3D kart racer set on the elevated, golden-hour Solaris Heights circuit. Race three laps against eight distinctive drivers, chain drift boost tiers, and manage items while keeping an eye on boss rival Duchess Dynamo.

## How to play

Serve the `game` folder with any static server, or run the included serve script from the project root. Open the served page in a modern browser and pick a line through the skyline. Keyboard controls work on desktop; touch controls are available on supported screens.

| Action | Control |
| --- | --- |
| Drive / steer | Arrow keys or WASD |
| Drift | Space |
| Use item | Left Shift or X |
| Pause | Escape or P |
| Restart race | R |
| Change quality | Q |
| Mute audio | M |
| Touch driving | On-screen steering and action buttons |

## Racers

| No. | Racer | Silhouette |
| ---: | --- | --- |
| 7 | Ember | Player formula-mini with a low, nimble profile |
| 1 | Duchess Dynamo | Crown spoiler above a sharp executive nose |
| 3 | Teal Tempest | Speedboat body with a long tapered bow |
| 8 | Bruiser | Wide buggy stance and chunky wheel arches |
| 13 | Phantom | Smooth, fully closed canopy |
| 5 | Sunny | Retro round bodywork and friendly curves |
| 9 | Voltage | Exposed coils and looping cables |
| 66 | Rustbucket | Scrappy hotrod with an oversized front end |

## Features

- Rubber-band AI keeps the pack competitive across the full three-lap race.
- Three-tier drift boost rewards holding a clean slide through corners.
- Seeker, turbo, slick, and shield items provide distinct ways to attack or defend.
- Rival watch tracks Duchess Dynamo, while a minimap shows the field around the circuit.
- Synthesised WebAudio supplies the race soundscape without downloaded audio assets.
- Quality levels let players balance visual detail and performance.
- Deterministic staged scenes support repeatable cover, grid, drift, and finish shots; autopilot hooks make those scenes easy to stage.

## Project structure

- `game/index.html` — page shell, loading state, and ordered script loading.
- `game/src/style.css` — responsive presentation for the game and HUD.
- `game/src/main.js` — browser startup and loading-state handling.
- `game/src/audio.js` — synthesised sound effects and music.
- `game/src/world.js` — Solaris Heights circuit, skyline, and scene setup.
- `game/src/karts.js` — racer models, driving behaviour, and item interactions.
- `game/src/hud.js` — race display, minimap, and touch controls.
- `game/src/race.js` — race flow, staged scenes, and coordination of game systems.
- `shots.json` — local URLs for the four staged scene captures.

## Licence

MIT

This game was entered in the [make.fun best kart racer competition](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
