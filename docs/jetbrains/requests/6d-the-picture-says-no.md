# Request 6d: the tests are green, the picture is not

I drew your building in `app/stand/tower.ts`. All tests pass. On the crowd screen the first 46 lights form **one diagonal line** from the bottom left to the top right. Look at `docs/jetbrains/building-before-after.jpg` (left).

The step of 107 spreads the numbers from 0 to 280. But the windows hang in 20 floors of 14 (`windowAt()` in `tower.ts`: floor = place / 14, column = place % 14, and place 280 is the light on the roof). In that grid a fixed step draws a line. My request said "spread over the whole building" and did not say how to measure it. That was my mistake, here is the measure:

1. Among the first 20 lights no two are neighbours, not even at a corner.
2. After 40 lights every quarter of the building (upper or lower ten floors, left or right seven columns) has between 7 and 13 of them.
3. After 40 lights no straight diagonal, floor or column holds more than 5 of them.
4. The roof light, place 280, is the very last one. It should be the reward for number 281.

Add these four as tests first and show me which of them fail with the code as it is now. Then change only the order in `app/game/building.ts`. The order must stay the same every day and on both screens, with no `Math.random()`: the seeded generator in the project is fine. Every place is still used exactly once. Keep all other tests. An older test may only change if it has the number 107 or a fixed place written in it, tell me which.
