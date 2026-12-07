[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kerekariger7l3/moonlight-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kerekariger7l3/moonlight-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Built for [make.fun's "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

# Moonlight Cup — 5-a-side street soccer

An original browser soccer game for the make.fun bounty
[best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600):
the Ember Foxes vs the Tide Sharks under the floodlights. Top-down 2D canvas,
no build step, no network — open `game/index.html` in a desktop browser and play.

## How to play

You are Ash, captain of the Ember Foxes (orange, gold ring).

- **Move:** WASD or arrow keys.
- **Shoot:** hold **Space** to charge the shot, let go to fire at the goal.
- **Pass:** tap **Space** to pass to the most open teammate, or **click** a spot
  on the pitch to pass towards it.
- **Pause:** **P** or **Esc**.

First to 3 goals, or the best score at full time (2:00 on the clock). Tied at
full time? Golden goal — the next goal wins the Cup. A shooting star crosses
the pitch once a half: first to touch it gets a 10-second speed + shot boost.

## Files

- `game/` — the playable game as static files (`index.html` + `src/` modules).
- `screenshots/` — three real renders of the game in a browser (1280x480).
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `/output/dossier.json` (run locally with
  `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`).
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.

## License

MIT — see `LICENSE`.
