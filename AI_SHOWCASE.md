# Skyline Reflex | How we caught a green test suite that hid missing work

**Best AI-Powered Workflow Story** · Cloud9 × JetBrains · Event Mini Game

We asked Junie in WebStorm for four leaderboard tests. The suite passed. It still had ten tests.

## The review that changed our workflow

The first diff replaced two existing cases. We wrote a narrower request. Keep every existing test and the production leaderboard unchanged. Add four independent cases for corrupt storage, tied scores, midnight rollover and the daily cap. Then we counted tests again and inspected the changed files.

| Evidence | What we checked |
|---|---|
| [Initial request](docs/jetbrains/junie-1-prompt.webp) and [first run](docs/jetbrains/junie-1-result-10-tests.png) | Ten cases before and ten after |
| [Second run after the narrower request](docs/jetbrains/junie-2-result-14-tests.png) | Four additional cases, fourteen total |
| [WebStorm terminal](docs/jetbrains/webstorm-terminal-tests-tsc.png) | The project suite and type check at that stage |
| [Air label change](docs/jetbrains/air-task2-grid-label.webp) and [test run](docs/jetbrains/air-task2-tests-48.webp) | More precise data attribution with the benchmark numbers unchanged |
| [Air documentation review](docs/jetbrains/air-task3-readme.webp) | The documented test count had fallen behind the suite |

## The race that looked right and was not

Later we let players race today's #1, moment by moment. All 95 unit tests passed and the screen looked good. Then we read the saved score samples from one automated round. In the first seven seconds of scoring the "live" score fell nine times, once by 750 points in a quarter of a second. It was a running average: one fast hit showed 3,000 of 3,000, and everything after that could only pull it down.

We wrote a test that plays a whole round and checks three things: the first hit is not worth full marks, the score never drops sharply while every target is hit, and it ends on the final total. In WebStorm it failed with a 109-point drop, because a target that had only just appeared already counted as a miss. The fix is in [`state.ts`](app/game/state.ts) and [`phases.ts`](app/game/phases.ts). Final scores follow the same formula as before.

| In WebStorm | |
|---|---|
| ![One failing test: expected 109 to be less than 60](docs/jetbrains/webstorm-live-score-red.jpg) | ![All 96 tests pass after the fix](docs/jetbrains/webstorm-live-score-green.jpg) |

The lesson matches the first one. A green suite tells you what you asked. Look at the data the player sees. The shared run configurations are in [`.idea/runConfigurations`](.idea/runConfigurations).

## Why a booth operator cares

The new cap test helped distinguish two questions. How many scores can the board retain? How many rounds actually finished? After 200 entries, a leaderboard alone cannot answer both. In V9 we separated the daily counters and stopped displaying a precise rank beyond the retained scores. [Two additional tests](app/stand/booth.test.ts) exercise 202 descending scores and 1,100 counted rounds. The [Chromium log](endurance-1100.log) records 1,130 accelerated games with zero recorded errors.

Our review now starts with an observable outcome and a list of files the agent must leave unchanged. We compare counts, read the diff and run the whole suite. We did not measure hours saved.

**Current build** · 96 Vitest tests, 12 Python tests, 29 Playwright scenarios. Earlier screenshots and QA milestones below retain their original counts. AI coding agents worked on the game, tests and independent QA.

## The setup

One human manager and a team of AI agents, each with a narrow role:

| Role | Job |
|---|---|
| Project manager (PM) agent | Owns the plan, splits tasks, reviews, writes the docs |
| Dev A (game) | State machine, three phases, scoring |
| Dev B (data) | GRID metric research, aggregation script, `pro-benchmarks.json` |
| Dev C (stand/UI) | Leaderboard, second screen, kiosk mode, graphics and sound |
| Independent QA agent | Tests and judges the result against the hackathon rules, without having written the code |

Rules shared by all: zero cost, no raw GRID data in the repo, original names and assets, English UI, a written status file as the single source of progress.

## What worked

- **Narrow roles with a written contract** (`contracts.ts`) let three developers work in parallel without stepping on each other.
- **Independent QA.** The QA agent did not write the code and found problems the developers did not. Round 1 produced an 11-item bug list by severity.
- **Measured claims.** The "reusable booth game" claim is backed by a 505-game endurance run, not asserted.
- **Honest metric.** The data developer rejected three more tempting metrics (round start to first kill, trade time, damage-to-kill) and documented why in `tools/grid/METRIC.md`.

## What did not work / limits

- QA round 1 scored the project at 44% (8 of 18 rules checklist items). The product was stable; what was missing was packaging (README, LICENSE, demo link, video) and the JetBrains evidence.
- Early on the code was written outside any JetBrains IDE. This is stated openly; see the JetBrains section below for what was done afterwards.
- E2E files needed `// @ts-nocheck` until `@types/node` was added.
- A free-text status file is easy to let drift; the PM had to keep it current by hand.

## Historical baseline from QA round 1

| Metric | Value |
|---|---|
| Unit tests (Vitest) | 41 |
| Python tests | 11 |
| E2E tests (Playwright) | 11 |
| Total passing at QA round 1 | 63 |
| Endurance run | 505 games, 357 s, 0 errors, heap 0.89 to 1.17 MB, 60 FPS |
| Build size | 21.1 kB (9.1 kB gzipped), one HTML file |
| Pro samples behind the comparison | 8,915 from 129 series |
| QA round 1 findings | 11 (1 high, 4 medium, 6 low or info) |

### Bugs found by QA round 1 (examples)

1. **High, reaction-time floor.** A scripted mouse bot produced 76 of 77 reactions under 100 ms (minimum 5 ms, median 10 ms) and scored 8,973 of 9,000. Nothing rejected impossible reactions, so "beat the pros" would have given a bot 99%. The metric document itself used 100 ms as the human floor; the game did not.
2. **Medium, test games polluted the real leaderboard.** 500 autoplay games put 200 bot scores into today's top list.
3. **Medium, empty game recorded.** Starting and doing nothing for 67 s produced a 0-point entry, a "#1 TODAY" screen and "Median reaction 0 ms".
4. **Medium, pro comparison missing** at that moment (waiting on data permission); later filled by the aggregate.

Result: items 1-4 were fixed before round 3 (100 ms reaction floor, separate autoplay leaderboard namespace, idle runs not saved, test hooks only with `?test`/`?autoplay`). Later rounds raised readiness from 44% to 61% (round 3); the suite grew from 41 to 103 tests (Vitest 71, Python 12, Playwright 20) with a 500-game endurance run and zero errors.

## JetBrains evidence

[Screenshots of the sessions and test runs](docs/jetbrains/).

### Junie (in WebStorm)
Task: leaderboard tests. Prompt: "add tests for corrupt localStorage value, tie sorting, day rollover and the 200-entry limit; do not change leaderboard.ts".
- First attempt: Junie rewrote two existing tests instead of adding new ones (10 tests before, 10 after). We caught it by counting tests in the repo.
- Second prompt asked explicitly for 4 NEW tests. Result: 14 tests in the file (was 10), 48/48 in the whole suite, `tsc --noEmit` clean, `leaderboard.ts` untouched.
- Screenshots: `junie-1-prompt.webp`, `junie-1-result-10-tests.png`, `junie-2-result-14-tests.png`, `webstorm-terminal-48-tests.png`, `webstorm-terminal-tests-tsc.png`.

### JetBrains Air
- Task 2: show the benchmark source as "GRID pro data 2025" without the bracketed abbreviation. Air changed only `app/stand/screens.ts` and `screens.test.ts`; numbers and JSON untouched; 48/48 tests, `tsc` clean. Screenshots: `air-task2-grid-label.webp`, `air-task2-tests-48.webp`.
- Task 3: document the 100 ms rule in the README. Air checked `scoring.ts`, wrote the paragraph and reported that the README test count (41) did not match `npm test` (48); it did not change code. Screenshot: `air-task3-readme.webp`.

### WebStorm
Used as the IDE for the project and its integrated terminal for `npm test` and `npx tsc --noEmit`. The profiler was not used.

## Lessons

1. **Count things.** Junie's first attempt rewrote two tests instead of adding four; only counting tests before and after caught it.
2. **Keep QA independent.** The independent QA pass found the missing 100 ms floor that made "beat the pros" trivially cheatable by a bot.
3. **Give agents a "do not change" file.** Both Junie and Air tasks named files that must stay untouched, and the diffs confirmed it.
4. **Humans own the claims.** Source labels, brand wording ("Unofficial entry") and licence terms were decided by a person, not generated.
5. **Real data needs a licence check.** Raw GRID data never enters the repo; only aggregates do.

## Follow-up — the next visitor

A booth visitor could inherit the last player's difficulty. The agent reproduced this with a stored p10 value and a test expecting p50. The failing run and the passing rerun were recorded in WebStorm's integrated terminal. The agent changed the game to pass the previous level only on a deliberate rematch. The three focused tests cover a fresh visitor, the Elite cap and hit testing at multiple screen sizes.

Run `npm test -- app/stand/duelLevel.test.ts` to check the fix. The Playwright rematch test also checks the reset through the actual game UI. The Junie and Air clips in the video review their earlier sessions on leaderboard tests and the GRID label. They did not implement this fix. Automated gameplay illustrates the interface and is excluded from human playtest metrics.

## Booth operations and verification

The agent added the operator snapshot, CSV export and shareable score view. A 200-entry board alone cannot tell an operator how many rounds finished. The separate daily counters count completed rounds, including completed rematches. The UI shows “OUTSIDE TOP 200” when the saved scores cannot establish an exact rank. An automated test enters 202 decreasing scores to check the boundary. A separate test checks that importing a shared card never writes to the board. Run `npm test -- app/stand/booth.test.ts` and `npm run e2e -- operator.spec` after building.
