# Request 3: put it in the game

Connect `app/game/call.ts` to the run: countdown, three rounds, THE CALL, result.

First list every place that assumes three rounds, a total of at most 9000 or the old session length: the state machine, the live score, the ghost race, ranks, the rival, sharing, the crowd screen and saved scores. Then change only those.

- The three rounds stay exactly as they are, including their scores.
- The total can now reach 9900. Scores saved before this change stay valid and stay on the board.
- An old ghost that is too short is dropped quietly, as now.
- A visitor who walks away during THE CALL is reset like in any other round.
- `?autoplay` answers the calls too, so the long unattended run still works.
- Draw it in `app/stand/screens.ts` with the robots that are already there: two halves, a team in each, big numbers, one line of text. After the answer show both shares and mark the right side.
- The crowd screen shows the same two teams at the same moment, with the line SHOUT IT: LEFT OR RIGHT? It must not show the answer before the player does.

Tell me the tests before and after, and which existing tests you had to change and why. If a test only fails because it counts to three or to 9000, show me the line first.
