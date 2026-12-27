# Request 6: one window for every visitor

Today only the best ten of the day see their name on the crowd screen. Everybody else plays, gets a number and leaves nothing behind. I want a building with **281 windows** on the crowd screen, dark in the morning. **Every finished run lights one window.** If the player's median answer was faster than the pro median (281 ms), the window is gold, otherwise it is blue. The booth's goal for the day: light the whole building.

This request is the rules only. Write `app/game/building.ts` and `app/game/building.test.ts`. No drawing, no DOM. I will draw it after I have read your code.

1. Export the number of windows, 281. It has to follow the pro median in the data (`targetMs()` in `app/stand/challenge.ts`), so say in a test that the two are equal.
2. A function takes today's saved scores (`LeaderboardEntry[]`, in any order) and the target in ms, and returns the lit windows in the order in which they were lit: the place in the building (0 to 280), the callsign, the rounded ms, and gold or not. A run without any hit-back time (0 ms) still lights a blue window.
3. The windows must not fill row by row. The first lights are spread over the whole building, and the same window number always gets the same place, today and tomorrow, on both screens. No place is used twice.
4. The same function says how many windows are lit, how many are gold, and which one is the newest. After 281 the building is full: more runs change nothing in the count and never return more than 281 windows.
5. "Faster than 281 ms" must mean the same as in `challengeResult()` and in the staff report: the rounded time is lower. A tie is not gold.
6. The leaderboard keeps 200 scores a day (`MAX_PER_DAY` in `app/stand/leaderboard.ts`). That is too few for 281 windows. Raise it to what the building needs. Before you do, look at what happens to window order when the list is full and the lowest score is dropped, and tell me if my idea breaks there.

Tests: an empty day, one run, a tie at 281, 282 and 280 ms, 0 ms, two runs in the same millisecond, scores given in a shuffled order, exactly 281 runs, and 400 runs. Use the real `addScore` for the last one.

Keep every existing test. If one of them has the number 200 written in it, stop and tell me which.
