# Request 3: put it in the game

Connect `app/game/call.ts` to the run: countdown, three rounds, THE CALL, result.

First list every place that assumes three rounds, a total of at most 9000 or the old session length: the state machine, the live score, the ghost race, ranks, the rival, sharing, the crowd screen and saved scores. Then change only those.

## The game
- The three rounds stay exactly as they are, including their scores, their order and "ROUND 1/3". `phases` in a result keeps three entries. The points from THE CALL are a separate field, and `total` includes them.
- THE CALL starts with a short introduction like the rounds have (1500 ms): **THE CALL**, and below it *Real pro rounds. Which number is true?*
- The total can now reach 9900. Scores saved before this change stay valid and stay on the board. An old ghost that is too short is dropped quietly, as now.
- A visitor who walks away during THE CALL is reset like in any other round.
- The daily seed gives everyone the same three calls that day.
- `?autoplay` answers the calls too, so the long unattended run still works.

## The picture (1600 x 900 field, drawn over the same compound)
- Top: `2 AGAINST 3`, very large. Under it `THE DEVICE IS ARMED` in gold, or `DEVICE NOT ARMED` dimmed.
- Middle: the attackers on the left as the white and cyan robots, the defenders on the right as the orange ones, using the robot pictures that are already in `site.ts`. As many robots as players. They face each other.
- The question: `HOW OFTEN DO THE 2 WIN?` (`THE 1` becomes `DOES THE 1`).
- Bottom: two big buttons, left and right half, each with its number. A thin bar shows the time left. On a wide screen a press beside the field counts for the nearer half.
- After the press: the real number turns green and grows a little, the decoy fades, and one line says `TRUE IN 937 PRO ROUNDS`. If the player was wrong or late, their choice turns red.
- No text smaller than 26 field units. Respect `reduced()`.

## The other screens
- The result screen shows the points from THE CALL next to the three rounds without crowding them.
- The crowd screen shows the same picture at the same moment, with `SHOUT IT: LEFT OR RIGHT?`. It must not show the answer before the player does. Validate the new message the way `validFeed` does.
- Update `README.md` and `JUDGES.md` only where a sentence about three rounds, the length or the maximum became untrue.

## Checks
Add tests for a whole run played through THE CALL, for walking away during it, for an old saved score and an old ghost, and for a crowd message that is broken. Tell me the tests before and after, and which existing tests you had to change and why. There are 125 TypeScript tests, 30 Python tests and 30 browser scenarios (`npm run build && npm run e2e`) now.
