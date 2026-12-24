# Request 1b: a mistake in my first request

I compared your count with a separate one. Yours was right where they differed: my script had missed players who kill themselves.

But request 1 said that arming is the event `player-completed-plantBomb`. In some rounds the feed has only `team-completed-plantBomb`. We both missed those.

1. In `tools/grid/calls.py` treat either event as arming. Two events for the same arming must not count twice.
2. Add one test for a round that has only the team event, and one for a round that has both.
3. Use the source wording `pro tier-1 matches 2025 (GRID)`, the same as `app/data/pro-benchmarks.json`. Build the year the way `aggregate.py` does.
4. Run the count again and write the JSON.

Change only `tools/grid/calls.py`, `tools/grid/test_calls.py` and `app/data/pro-calls.json`. Another task is adding `app/game/call.ts` at the same time; leave it alone. There are 27 Python tests now.

Tell me the tests before and after, and which situations moved by a point or more.
