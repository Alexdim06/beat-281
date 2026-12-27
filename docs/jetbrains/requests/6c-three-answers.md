# Request 6c: three answers

1. Yes, update that test in `app/stand/booth.test.ts` too. Use `MAX_PER_DAY` and two rounds more than it, so it keeps proving the same thing: the scores that fall off are labelled honestly.
2. Yes. Two runs in the same millisecond cannot happen with one mouse. Any order is fine as long as it is always the same one.
3. You are right, and the code should stay that way. A round in which nobody pressed anything is not a visitor. "Every finished run" means every saved run.

There are no other open questions. If one more test has the old limit in it, change only the number and list it in your answer. Now write `app/game/building.ts`, its tests and the new limit.
