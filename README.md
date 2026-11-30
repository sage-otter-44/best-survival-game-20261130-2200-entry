[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/sage-otter-44/best-survival-game-20261130-2200-entry/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/sage-otter-44/best-survival-game-20261130-2200-entry/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# ASHENVALE — Last Light

A complete, original survival game that plays offline in a desktop browser. You are the warden of a misty vale: gather wood, stone and berries by day, build a campfire before dark, and hold the night against the gloomhounds. Fire is a wall, a spear is an answer, and a meal roasted at the fire is worth three raw berries.

## How it plays

- **Day** — chop oaks and pines for wood, break rocks for stone, pick berry bushes, tap resin pines. Hunt rabbits for meat. Craft before dusk.
- **Night** — gloomhounds wake and hunt you. They will not cross firelight, and a resin torch pushes them back. Away from the light, the cold dark drains your health.
- **Survive** — hunger drains faster at night and while sprinting. Eat berries to get by; roast berries or meat at a campfire for a proper meal that also heals. Survive as many days as you can — the nights grow longer, and more hounds come.

## Controls

| Input | Action |
|---|---|
| WASD / arrows | Move |
| Shift | Sprint (drains hunger faster) |
| Mouse | Aim |
| Click | Swing axe / spear |
| E | Gather by hand (berries, resin) |
| C / Tab | Crafting panel |
| 1–5 | Hotbar: axe, spear, torch, eat berry, eat meal (or craft, while the panel is open) |
| F | Eat raw meat in a pinch |
| M | Mute |
| R | Restart after the vale takes you |

## Crafting

- **Campfire** — 5 wood + 3 stone. Light that holds the night back.
- **Resin Torch** — 2 wood + 1 resin. A carried flame; burns while you hold it.
- **Stone Spear** — 3 wood + 2 stone. Long reach, hard hit.
- **Roast Berries** — 3 berries, at a campfire. **Roast Meat** — 1 meat, at a campfire.

## Weather

Clear days, wind that scatters leaves, fog that closes the vale in, and rain on the pond. The weather is mood and warning at once: when the light goes gold, the night is coming.

## Running it

Serve `game/` with any static server and open `index.html` — no build step, no network request, every file it loads lives under `game/`. Sounds are synthesised with WebAudio; there are no audio files.

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/config.js` — every tuning number
- `game/src/random.js` — seeded RNG and noise, so one seed grows one vale
- `game/src/world.js` — world generation and harvest lookups
- `game/src/input.js` — keyboard and mouse state
- `game/src/audio.js` — synthesised sound effects and ambience
- `game/src/inventory.js` — the pack and the crafting recipes
- `game/src/entities.js` — the warden, the hounds, the rabbits, the fires
- `game/src/render.js` — the vale, the light, the weather, the HUD
- `game/src/shots.js` — deterministic scene presets for the screenshots
- `game/src/main.js` — the loop, the clock, the win/lose arc

## License

MIT — see `LICENSE`.
