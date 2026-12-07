# Moonlight Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kerekariger7l3/moonlight-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kerekariger7l3/moonlight-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original 5-a-side street-soccer browser game, built for the
[make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

**Ember Foxes vs Tide Sharks** — a 2-minute match under the floodlights.
You captain the Foxes (#9 Ash). First to 3 goals wins, or the most goals at
full time; a tie goes to a golden-goal extra time. Once per half a shooting
star crosses the pitch: first to touch it gets 10 seconds of speed and shot
power. Rebound walls keep the street game flowing — no throw-ins, no waiting.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step, no install.

- **Move:** WASD or arrow keys
- **Sprint:** hold Shift (uses stamina, shown bottom-left)
- **Shoot:** hold SPACE to charge, release to shoot — aim with the mouse
- **Pass:** X key, or click anywhere on the pitch
- **Pause:** P · **Restart:** Enter

## What is in the game

- Top-down pitch with marked areas, two goals with nets, floodlight glow and
  a reacting crowd in the stands
- Two full teams of 5 with AI teammates, opponents and diving goalies;
  passing, pressing, tackling, charged shots and stamina
- Scoreboard and match clock always on screen; goal flashes, saves, a
  scorers list and a full-time screen with the winner
- The Moonlight twist: the ball leaves a glowing trail, and the shooting
  star grants a visible boost
- Screenshot poses (`?shot=start|play|end`) for the entry's renders

## Layout

- `game/index.html` — the page, loads the scripts below
- `game/src/config.js` — pitch, teams, rules and tuning
- `game/src/random.js` — seeded RNG
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — match state, ball physics, AI, scoring, clock
- `game/src/render.js` — pitch, players, HUD, screens
- `game/src/shots.js` — screenshot poses
- `game/src/main.js` — game loop and screen flow
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `/output/dossier.json` (run with `MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — three real renders of this game's own code

## License

MIT — see `LICENSE`.
