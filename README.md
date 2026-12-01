# Ember Isle — a tiny survival game

A lone forager survives days and shadow-wolf nights on a small island.
A make.fun bounty entry (competition `best-survival-game-20261130-2200`).

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no libraries — just canvas.

- **WASD / arrows** — move
- **Click** — chop trees, mine rocks, pick berries, swing the axe
- **Space** — axe swing (fight wolves)
- **E** — eat (roast first, then berries, then raw meat)
- **F** — build a campfire (3 wood + 2 stone): light holds wolves back,
  warmth heals you, meat roasts beside it
- **V** — raise a wooden wall (2 wood) where the mouse points
- **P** — pause · **M** — mute

Gather by day, survive the night: wolves come with the dark, circle
outside the firelight, and gnaw through walls. Rain comes and goes.
How many days can you last?

## Files

- `game/index.html` — the page
- `game/main.js` — bootstrap, game loop, input, camera, day/night clock
- `game/world.js` — the island: terrain, trees, rocks, bushes, fires, walls
- `game/player.js` — the forager: movement, axe, gathering, eating
- `game/enemies.js` — the shadow wolves
- `game/crafting.js` — campfires, walls, cooking
- `game/hud.js` — health/hunger, day dial, inventory, title/pause/game-over
- `game/audio.js` — WebAudio sound effects (synthesized, no files)
- `game/particles.js` — hits, pickups, embers, rain
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `buildDossier`
- `vendor/makefun-game.ts` — the kit's library, copied unchanged
