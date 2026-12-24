# Request 2: the rules of THE CALL

Write `app/game/call.ts` and `app/game/call.test.ts`. Logic only, no drawing, no changes to other files.

After the third round the player gets three calls. Each call shows two teams side by side, for example "2 against 3, armed" on the left and "4 against 5" on the right. Both are seen from the attackers' side. The question is always the same: **which team wins more often?** The player presses the left or the right half of the field.

- The situations come from `app/data/pro-calls.json`. Pass them in as an argument, so the tests can use their own.
- The gap between the two shares is large in the first call (25 points or more), medium in the second (15 to 24) and small in the third (8 to 14). Never below 8.
- Never offer a pair where one side has both more teammates and fewer enemies with the device in the same state. That needs no thinking. If a gap has no such pair left, take the nearest gap that does.
- No situation appears twice in one run. The right answer is not always on the same side. Same seed, same calls.
- A call is open for 4000 ms, then the answer shows for 1600 ms. A press in the first 250 ms is ignored, so the last shot of the round before does not count as an answer.
- Right: 200 points plus up to 100 for speed. Wrong or no answer: 0. The step is worth at most 900.
- Export what a screen needs: the pair, the time left, the answer, what the player chose and the points so far.

Tests: play twenty different seeds from start to end and check every rule above from the outside. Add the edges: a press at 249 and at 250 ms, a press after the time is up, two presses in one call, and the frame that arrives late and skips past the end.
