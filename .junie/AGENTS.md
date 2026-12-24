# Beat 281: rules for Junie

A booth game in TypeScript and Canvas, built into one HTML file that runs with no network. One mouse, one minute and a half, no keyboard, no login.

## The four rules
1. **Report numbers.** Say how many tests there were before and how many there are after, and list every file you changed.
2. **Do not touch what the request does not name.** Never delete, rename, skip or rewrite an existing test unless the request says which one and why.
3. **Test what the player sees.** Play a whole round in the test, not only the formula inside it.
4. **Say when I am wrong.** If something in the request does not match the code, stop and tell me instead of quietly fixing it.

## Code
- New files in `app/game` are pure. Time comes in as `now` in milliseconds, chance comes from the seeded `Rng`. No `Date.now()`, no `Math.random()`, no DOM. Two older places are allowed exceptions: the default date in `daily.ts`, and `championship.ts`, which also stores the ghost.
- The field is 1600 x 900. Drawing lives in `app/stand`, wiring in `app/main.ts`.
- No new dependencies. No network calls. Reuse what is already there.
- Keep the text on screen short, in English, and readable from two metres.
- Respect `reduced()` (less motion) in anything that moves.

## Match data
- The raw match files live outside this repository, in the folder named by `STL_DATA_DIR`. Never copy them, or rows from them, into the repository, a test or an answer.
- Only totals and percentages may be written to `app/data`. Test fixtures are invented.

## Words and pictures
- Original names and art only. No names, maps, characters or weapons from existing games on screen.
- Do not suggest that a team or a company endorses the game.

## Before you say you are done
Run `npm test`, `npx tsc --noEmit` and, for Python, `python3 -m unittest discover tools/grid`. Do not commit; I review and commit.
