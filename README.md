[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mohamad824/best-kart-racer-game-20261222-1600-v13/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mohamad824/best-kart-racer-game-20261222-1600-v13/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# SOLARIS SKYLINE GP

**SOLARIS HEIGHTS · 3 LAPS · 8 RACERS**

Out-drift Duchess Dynamo and steal the Sunspire Cup!

## The eight karts

| # | Racer | Silhouette | Smoke |
|---:|---|---|---|
| 7 | Ember (player) | Orange F1-mini with a pointed nose, open cockpit, front wing, and tall rear wing | Orange |
| 1 | Duchess Dynamo | Elegant purple racer with a long curved body, swept fenders, and a high arched crown spoiler | Violet |
| 3 | Teal Tempest | Teal speedboat racer with a raised bow, dorsal fin, and twin exhaust stacks | Teal/cyan |
| 8 | Bruiser | Short, wide red buggy with oversized rear wheels, a thick bumper, and roll cage | Dusty red |
| 13 | Phantom | Slim black-blue racer with a tinted closed canopy, sharp tail fin, and cyan underglow | Blue-violet |
| 5 | Sunny | Rounded yellow open-top retro racer with small whitewall wheels and chrome bumpers | Warm yellow-white |
| 9 | Voltage | Electric blue open racer with exposed cables, copper coils, and lightning graphics | Electric blue |
| 66 | Rustbucket | Brown hotrod with a long hood, exposed engine, side pipes, and patched panels | Brown-grey |

All racers share the same handling and collision size. Their visual shapes, paint, smoke, and driver details distinguish the lineup.

## Controls

- **WASD / arrow keys:** steer and accelerate
- **Shift:** drift
- **Space:** use held item
- **P:** pause or resume
- **R:** restart
- **Q:** cycle Low, Medium, and High quality; starts at Medium
- **Touch:** use the on-screen driving controls and item button

## Race

Race three laps around an elevated golden-hour city circuit against seven rivals. Drift to charge a boost, then release for blue, purple, or gold boost. Collect item boxes for a seeker, turbo, slick hazard, or shield. Duchess Dynamo is the rival boss. The race includes a countdown, lap and time HUD, minimap, speedometer, rival watch, podium finish, and confetti. A synthesized WebAudio soundtrack provides engine, drift, boost, item, countdown, and finish sounds.

## Staged scenes and hooks

Open the game with `?shot=cover`, `?shot=grid`, `?shot=drift`, or `?shot=finish` for deterministic cover, start grid, drift, and podium scenes. `?auto=win` and `?auto=lose` run quick race finishes; results are exposed as `window.__raceResult`. `?fps=1` measures a Medium-quality race with `window.__fpsResult`, and `window.__fpsProbe(seconds)` can measure on demand. Kart triangle counts are available as `window.__kartStats`.

## Run locally

From this directory:

```sh
bun serve.ts
```

Or, with a Node version that supports TypeScript type stripping:

```sh
node --experimental-strip-types serve.ts
```

Then visit [http://localhost:8080](http://localhost:8080).

The game code is original to this entry. Three.js is supplied as `game/vendor/three.min.js`.

