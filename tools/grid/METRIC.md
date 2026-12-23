# Pro benchmark metric: return-fire time

## Choice
**Return-fire time** = time from a pro first *taking* a gun hit from an enemy to that pro's **first gun hit back on the same enemy**.

- `metricLabel`: `return-fire time (hit taken -> first hit back)`
- `source`: `pro tier-1 matches 2025 (GRID)` (no trademarks; the tier-1 series in the data are all 2025)
- Suggested on-screen text: "Your reaction beat 55% of pro return-fire times (n = …, pro tier-1 matches 2025, GRID)".
  Do not call it "pro reaction time" or "first duel": it is the closest reaction-like signal in the feed, not a lab test.

## Why this one
- The feed has no aim/crosshair or "enemy became visible" event, so true visual reaction time cannot be measured.
- Being hit is a clear timestamped stimulus, hitting back a timestamped response, and the gap is sub-second, the same range as a booth click.
- Rejected: round start to first kill (10-40 s, not a reaction). Trade time (1-4 s): every human would beat ~all pros, percentile always 99. Damage-to-kill: measures weapon TTK.

## Real data format (checked on the clone, Dec 2026)
- `val/events_{seriesId}_grid.jsonl.zst`: one envelope per line, `occurredAt` UTC ISO with real ms precision (last digit uniformly distributed). Exactly one `player-damaged-player` per envelope in the series checked.
- `player-damaged-player`: attacker `actor.id`, victim `target.id`, teams `actor.state.teamId` / `target.state.teamId`.
  Weapon or ability: `actor.stateDelta.round.damageDealtSources[0].source.name` (e.g. `vandal`, `phantom`, `incendiary`, `hot-hands`). Damage type in `...damageTypes[].type` (`enemyDamage`).
  Note: `actor.state.game.id` is the *player* id (per-player game state), not the map id.
- Map (game) id: `actor.id` of `game-started-round` (actor type `game`), `target.id` of `series-started-game`.
- `player-killed-player`: victim `target.id`.
- `meta/games.csv`: `title` (`val`/`lol`), `game_id`, `session_valid` (98 of 2081 VAL games are `False`).
- `val/series.csv` `event`: tier-1 = `VCT Americas - Kickoff/Stage 1/Stage 2 2025` (106 series) + `VALORANT Masters - Masters Toronto` (24). The rest (~727) is Game Changers.

## Exact definition (tools/grid/aggregate.py `series_samples`)
- Only `player-damaged-player` with an enemy (different `teamId`), not self, weapon in the gun list (`GUNS`). Utility/ultimate damage is dropped for both stimulus and response.
- Engagement opens when A hits B and B has not hit A in the previous 1500 ms (A is the initiator).
- Sample = time to B's first gun hit on A, kept if 100 ms <= dt <= 1500 ms. Under 100 ms B was already shooting (human floor), so the distribution starts at 100 by construction. Over 1500 ms is a new engagement.
- Engagement dropped when A or B dies (`player-killed-player`); all state reset on `game-started-round`, `game-ended-round`, `series-started-game`.
- Games whose `game_id` has no `session_valid == True` row are skipped.
- Output: n + 101 integer quantiles (p0..p100). Nothing else.

## Real result (tier-1, `--event-filter 'VCT|Masters'`)
- 129 series used (130 in the filter; one gave no samples), n = 8,915 samples.
- p10 = 125 ms, p25 = 172, p50 = 281, p75 = 452, p90 = 786 (p0 = 100 by the floor, p100 = 1498 by the cap).
- VCT Americas only (`--event-filter VCT`, 106 series): n = 7,301, p50 = 281, p90 = 787. Adding Masters changes nothing.
- Resulting booth percentiles (share of pro samples slower): 150 ms -> 82, 200 -> 68, 250 -> 57, 300 -> 46, 350 -> 37, 400 -> 30, 500 -> 21, 700 -> 12.
  A typical 200-350 ms click lands at 37-68%, so the comparison is not stuck at 1 or 99.
- Plausible: the median (281 ms) is in the range of human visual reaction time, plus a long tail from repositioning or swapping targets.

## Cloud9 line-up
`--event-filter 'VCT|Masters' --team Cloud9 --label 'VCT Americas' --out app/data/cloud9-lineup.json` writes one median per player of the 2025 VCT Americas roster, from 19 series, by the same definition. Nothing else about a player is kept.
- mitch 266 ms (n = 124), neT 292 (132), OXY 301 (153), v1c 273 (139), Xeppaa 282 (127).
- A player needs at least 100 exchanges, otherwise the tool stops.
- The bootstrap confidence intervals of the five overlap, so the game lists them alphabetically and never ranks them.
- These are times inside real fights. They say nothing about who has the better reactions.

## Known limits
- Unfiltered window [0, 5000] on one series: ~26% of responses were under 100 ms (already firing), which is why the floor exists.
- GRID damage events look like one event per registered hit; we did not verify against in-game bullet counts.
- Maps rolled back by `series-!started-game` are not dropped (they are still real engagements).
- Pros respond while already in a fight; the booth player reacts to a cue from rest. A fun proxy, labelled as such.
