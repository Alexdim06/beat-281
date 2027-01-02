# Beat 281 in two minutes

**No time to play?** Open [both screens in one window](https://alexdim06.github.io/beat-281/?both). A bot plays at normal speed on the left, the crowd screen follows on the right. One button hands the game to you.

1. Open the [game](https://alexdim06.github.io/beat-281/) on a laptop with a mouse and turn the sound on. Shoot the drone on the title screen if you like, then click PLAY.
2. **Entry:** shoot each robot before the pink sight reaches it. **Drone:** hold the button and stay on it. **Hit Back:** they shoot first, you answer, and you spare the blue team. **The Call:** choose the true percentage.
3. The result opens with one answer: your median races 281 ms, five times slower than real time. The gap you see is the real gap. Then come the points, and how many of Cloud9's five 2025 medians you beat.
4. When the button lights up, click REMATCH for a faster pro, or go back and press 2 for a duel on one keyboard (A and L).
5. Open [both screens in one window](https://alexdim06.github.io/beat-281/?both), press PLAY IT YOURSELF and play again. Or open the [crowd screen](https://alexdim06.github.io/beat-281/#board) alone in a second window of the same browser. Beat the top score and the crowd screen announces it.

| Criterion | The short answer |
| --- | --- |
| Technology | One HTML file, no runtime dependencies, works offline. Junie wrote The Call, from the match data to the crowd screen. The tests run in WebStorm, Air edited the data attribution. [What each tool did](AI_SHOWCASE.md) |
| Design | Three rounds and The Call in roughly 90 seconds, a verdict you can see, a second screen for the crowd, automatic reset for the next visitor |
| Impact | The queue answers The Call with the player and sees when the lead changes. Local leaderboard, staff counters and CSV export. Not tried with visitors yet |
| Idea | The target is measured, not invented: 281 ms is the median over 8,915 exchanges from 2025 professional matches |

| What to check | Where |
| --- | --- |
| How WebStorm, Junie and Air were used, including what went wrong | [AI_SHOWCASE.md](AI_SHOWCASE.md) |
| Where 281 ms comes from, and what it does not measure | [README](README.md#how-it-works), [`pro-benchmarks.json`](app/data/pro-benchmarks.json), [`METRIC.md`](tools/grid/METRIC.md) |
| Cloud9's five medians, and why they are not ranked | [`cloud9-lineup.json`](app/data/cloud9-lineup.json), [`METRIC.md`](tools/grid/METRIC.md#cloud9-line-up) |
| Hit Back really surprises you, and is fair | [`phases.ts`](app/game/phases.ts) and its [test](app/game/hitback.test.ts) |
| Racing today's leader at the same second | [`championship.ts`](app/game/championship.ts) and its [test](app/game/championship.test.ts) |
| Rooms, robots, drone and weapon are modelled in code | [`tools/art`](tools/art) |
| It keeps running unattended | [1,128 rounds, latest run](endurance-current.txt) |

Not measured: how many real visitors ask for another round. No field trial has taken place yet.
