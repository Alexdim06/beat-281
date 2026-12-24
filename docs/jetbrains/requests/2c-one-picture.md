# Request 2c: my idea was too hard to read, make it simpler

Your code does what request 2 asked. I drew 2,000 runs from it, and the problem is in my request:

- In 44% of the calls one side is better in every way, so nobody has to think.
- In 37% one share is 95% or more, or 5% or less.
- A visitor has to read four team sizes and two devices in four seconds. That is too much.

New rules for `app/game/call.ts`. One picture, one question, two numbers:

> 2 AGAINST 3. THE DEVICE IS ARMED. HOW OFTEN DO THE 2 WIN?   31%   or   61%

- Each call has one situation. One number is its real share, the other is a decoy.
- Use only situations with a real share from 10 to 90. No situation twice in one run.
- The decoy is 30 points away in the first call, 20 in the second and 12 in the third, above or below by chance. It must stay from 3 to 97. If one direction does not fit, use the other.
- The real number is not always on the same side, and not always the larger one: in a run neither may happen three times.
- A press shows the answer at once. The answer then stays until the end of the slot. A slot is always 5600 ms (4000 to answer, at least 1600 to look), so every run has the same length.
- The rest stays: 250 ms guard, one press per call, 200 points plus up to 100 for speed, 900 at most, same seed same calls, late frames.
- Export `CALL_MS`, the length of all three slots together.

This time you may rewrite `app/game/call.test.ts`, because it tests the old rules. Keep the same spirit: twenty seeds, played from outside. Change no other file. There are 120 tests now; say how many there are after and which old cases are gone.
