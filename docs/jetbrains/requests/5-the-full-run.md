# Request 5: the full browser run found a bug

You told me that the full browser suite was not rerun. I ran it: 28 passed, 4 failed. All four are about THE CALL.

- `e2e/booth.spec.ts:105`, `e2e/features.spec.ts:75` (1280x720 and 3840x2160): the scripted player does not answer THE CALL. The game then never reaches the result.
- `e2e/features.spec.ts:219`: the simulated clock stops while THE CALL is still running.

**The first three show a real bug.** A visitor who shoots, then only watches THE CALL without moving the mouse, is treated as gone after 20 seconds without input. The run is thrown away one or two seconds before the result.

1. THE CALL ends by itself in 17 seconds. The idle reset must never happen during it, or during its introduction. Look for the simplest way to say that in `app/game/state.ts`. If `callEndsBeforeIdle` is no longer needed, remove it.
2. The idle reset during the three shooting rounds stays exactly as it is.
3. Add a unit test: a player whose last input is 10 seconds before the end of round three, and who never touches anything again, gets a result with 0 points for THE CALL and keeps the points from the rounds. Show me that it fails before the fix.
4. In `e2e/features.spec.ts:219` you may add the time of THE CALL to the simulated clock. Change nothing else in the browser tests: the scripted player who does not answer is a good test, keep it.
5. In `app/game/championship.ts` WebStorm's inspection says a field of `Race` can be `readonly`. If that is right, make it so.

Run the four failing scenarios and tell me the count of passed ones.
