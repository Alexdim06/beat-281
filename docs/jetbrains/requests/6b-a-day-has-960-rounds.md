# Request 6b: you are right, my idea breaks there

A list that drops its lowest score cannot also be the history of the day. So the list must never be full within one day.

A round takes about 90 seconds, so one mouse cannot finish more than 960 rounds in 24 hours. Set `MAX_PER_DAY` to **1000** and write that reason next to it in one line. Then nothing is dropped on a real day, and the order of the windows cannot move.

Of all the files with `200` in them, only two are about this limit. You may change only these lines:

- `app/stand/leaderboard.test.ts`, the test "stores at most 200 scores while returning the incoming score rank": use `lb.MAX_PER_DAY` instead of 200, in its name too.
- `e2e/endurance.spec.ts`, the line that checks `lsEntries`: 1000 instead of 200.

Everything else in request 6 stays as it is, go on with it. Add one more test: with 1000 stored scores, shuffled, the first 281 windows are the same as they were after run 281.

At the end run `npm test` and `npx tsc --noEmit`, and tell me the number of tests before and after.
