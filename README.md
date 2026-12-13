# Tidecall — a dawn fishing game

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/ww0917/tidecall-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/ww0917/tidecall-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Tidecall** is an original fishing game that runs entirely in the browser from static files — no build step, no network, no libraries. You are an angler on a wooden dock at dawn. Cast into a lake full of swimming fish, watch the bobber, hook the bite, and reel the fish in without snapping the line or letting it slip away. Six original species — from the humble Bluegill to the rare Golden Koi — each with its own depth, value and fight. Every catch is logged and valued, the dockside shop sells rod, line, lure and charm upgrades, and the day ends at dusk after 5:00.

## How to play

- **Cast**: click the water (or press `Space`). The bobber lands where you clicked.
- **Wait**: fish are drawn to the bobber. A nibble dips it — wait for the plunge, that is the bite.
- **Hook**: click or press `Space` the moment the bobber plunges (you have about 1.4 seconds).
- **Reel**: hold `Space` or the mouse button to reel. Keep the tension in the green band — too tight snaps the line, too slack lets the fish spit the hook. Tire the fish out and it is yours.
- **Bait**: `1` Worm (balanced), `2` Grub (bigger fish, harder fight), `3` Shiny Lure (rare fish, wild fight).
- **Shop**: `B` opens the dockside shop — spend the coins your catches earn on a sturdier rod, braided line, a golden lure and a lucky charm. `P` pauses, `R` reels the line back in.
- **The day**: you have 5:00 until dusk. The day-end tally shows your catch count, the day's total value, and your biggest fish.

## Deterministic

`?seed=N` reproduces the same day; `?shot=cast|bite|catch|shop` jumps to that screen for screenshots. The same seed always casts the same fish, bites and fights.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/` — the game itself: `index.html` plus one-job ES modules under `src/` (`config`, `random`, `world`, `render`, `input`, `audio`, `shots`, `main`).
- `screenshots/` — 4 real renders of the game in a browser.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
