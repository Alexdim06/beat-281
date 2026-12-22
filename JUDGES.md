# Beat 281 in two minutes

1. Open the [game](https://alexdim06.github.io/skyline-reflex/) on a laptop with a mouse. Click once and play the three drills, about 70 seconds. In the first one, beat the pink crosshair to each target.
2. On the result, look at the top left. Your median click races 281 ms, five times slower than real time. The gap you see is the real gap.
3. Choose REMATCH after three seconds for a faster rival, or press 2 on the title screen for a duel on one keyboard (A and L).
4. Open the [crowd screen](https://alexdim06.github.io/skyline-reflex/#board) in a second window of the same browser and play again. Beat the top score and the crowd screen announces it.

| What to check | Where |
| --- | --- |
| Where 281 ms comes from, and what it does not measure | [README, pro comparison](README.md#how-it-works), [`pro-benchmarks.json`](app/data/pro-benchmarks.json), [`tools/grid`](tools/grid) |
| Racing today's leader at the same second | [`championship.ts`](app/game/championship.ts) and its [test](app/game/championship.test.ts) |
| Points decide the board and ties are fair | [`leaderboard.ts`](app/stand/leaderboard.ts) and its [test](app/stand/leaderboard.test.ts) |
| It keeps running unattended | [1,130-round log](endurance-1100.log), [latest run](endurance-current.txt) |
| How WebStorm, Junie and Air were used, including what went wrong | [AI_SHOWCASE.md](AI_SHOWCASE.md) |

Not measured: how many real visitors ask for another round. No field trial has taken place yet.
