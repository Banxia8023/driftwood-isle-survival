# Driftwood Isle

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Banxia8023/driftwood-isle-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Banxia8023/driftwood-isle-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete survival game that plays offline in a desktop browser from its own files. You wash up on a procedurally generated island: chop trees and crack rocks by day, pick berries to eat, raise a campfire before dark — its light heals you and holds the wolves back — and wall in a little base to live through the night.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

WASD / arrows to move, Shift to sprint, mouse to chop, mine, fight and build, 1–6 to choose a tool, E to eat berries, P to pause. Health, hunger and energy are tracked at the top of the screen; the day/night dial shows how long until dark. Wolves hunt at night and drop meat. Survive as many days as you can — your best run is remembered in the browser.

## How it is built

- `game/` — the game itself, plain static files: `index.html` plus ES modules under `game/src/`. No libraries, no network requests, no build step. Sound is synthesized with WebAudio.
- `game/src/world.js` — the island generator (seeded), survival rules, wolf AI, gathering, crafting and the day/night cycle. It uses no DOM, so `test-survival.mjs` exercises it in Node.
- `game/src/render.js` — the canvas renderer: terrain, creatures, campfire light, night darkness and the HUD.
- `game/src/shots.js` — the four screenshot scenes (`?shot=day|gather|night|base`), each driving the real rules forward from a fixed seed, so every render is deterministic.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library. Run it twice and the dossier is byte-identical.
- `shots.json` — the four screenshots and the query that stages each one.

## Tests

```sh
node test-survival.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=banxia8023&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
