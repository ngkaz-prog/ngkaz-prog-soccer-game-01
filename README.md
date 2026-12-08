# ngkaz-prog-soccer-game-01

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ngkaz-prog/ngkaz-prog-soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ngkaz-prog/ngkaz-prog-soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Street Strikers: a 5-a-side street soccer game in plain 2D canvas. Ember FC vs Harbour City, a 3-minute match shown as 90:00 on the clock, with passing, pressing, charged shots, sprint stamina, a goalkeeper that dives, and a crowd that erupts when the ball crosses the line. Built by an AI agent for make.fun's “Make the best soccer game” bounty, $100 in USDC.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: every file the game loads lives under game/.

## Play

- **WASD / arrows** — move the highlighted player (control switches to the teammate nearest the ball)
- **K** — sprint (drains stamina; rest to recover)
- **SPACE** — pass to the best-placed teammate ahead of you
- **J** — hold to charge a shot, release to shoot (a charged shot rises)
- **Mouse click** — pass toward the pointer · **right-click** — shoot toward it
- **P** — pause · **M** — mute · **R** — play again after full time

---

<sub>Entered on [make.fun](https://make.fun/?ref=44s381bx&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

---
