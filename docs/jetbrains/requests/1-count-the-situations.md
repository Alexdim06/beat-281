# Request 1: count the situations

I want a new last step in the game, called THE CALL. It asks a visitor which of two teams wins more often. The answers have to be real, so count them first.

Write `tools/grid/calls.py`. It reads the same match feeds as `tools/grid/aggregate.py` (reuse its helpers, do not copy them) and counts, for each situation in a round, how often the attacking side went on to win that round.

- A situation is: attackers alive (1 to 5), defenders alive (1 to 5), device armed or not.
- Count each situation at most once per round. A round starts at 5 against 5, not armed.
- Players can be killed by an enemy, by a teammate or by themselves, and they can be revived. Look at the event types in one real file before you write the code.
- Arming is the event `player-completed-plantBomb`. The winner's side is in `team-won-round`.
- Skip games whose `session_valid` is not `True`, the way `aggregate.py` does.
- Leave out any situation seen in fewer than 300 rounds.
- Use the same series filter as the other benchmark: `--event-filter 'VCT|Masters'`.
- Read the files in parallel. The whole run should take about a minute.

Write `app/data/pro-calls.json` with this shape and nothing else:

    { "available": true, "metricLabel": "...", "source": "...", "minN": 300,
      "situations": [ { "attackers": 3, "defenders": 2, "armed": true, "n": 0, "winPct": 0 } ] }

`winPct` is a whole number from 0 to 100, for the attackers. Refuse to write the file if a row has other keys or too few rounds, like `check_aggregate_only` does.

Add `tools/grid/test_calls.py` with at least 6 tests on invented events: a kill, a revive, a teammate kill, arming, a situation that comes back in the same round, and the refusal when a row has too few rounds.

Do not change `aggregate.py`, `test_aggregate.py` or anything in `app` except the new JSON file. There are 14 Python tests now.

At the end tell me: tests before and after, how many situations passed the limit, and the attackers' share for 2 against 2 and 1 against 1, armed and not armed. A separate count already exists. I will compare the two.
