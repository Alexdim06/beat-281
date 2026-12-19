# AI Showcase: a team of AI agents builds SKYLINE REFLEX

Case study for the *Best AI-Powered Workflow Story* bonus. It describes how the project was built; sections marked TODO are filled in from real sessions and must not be filled with anything that did not happen.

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
- Early on the code was written outside any JetBrains IDE. This is stated openly; see the JetBrains section below for what was done afterwards. <!-- TODO (manager): keep, edit or remove once the real IDE history is known -->
- E2E files needed `// @ts-nocheck` until `@types/node` was added.
- A free-text status file is easy to let drift; the PM had to keep it current by hand.

## Real numbers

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

All three tasks below were run on 19 Dec 2026 with the JetBrains AI Ultimate credits (about 0.18 of 35 credits used). Screenshots are in `docs/jetbrains/`.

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
