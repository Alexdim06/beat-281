# Beat 281

*Previously named Skyline Reflex. The repository address and the current video still use the old name.*

**[▶ Watch the 2:28 demo on YouTube](https://youtu.be/EIr58l3kzGU)** · **[Play now](https://alexdim06.github.io/skyline-reflex/)** · [Open the second screen](https://alexdim06.github.io/skyline-reflex/#board) · [For judges](JUDGES.md)

[![Beat 281 — Can you beat 281 ms? Watch the gameplay demo on YouTube](assets/video-cover.png)](https://youtu.be/EIr58l3kzGU)

One mouse, three drills and a rival for the very first visitor: a pink crosshair races you to every Flick target, with its times drawn from professional matches. Play a 70-second round, see where you stand on the daily board and take on a faster opponent with one click.

**Why 281 ms?** That’s the median time to hit back across 8,915 exchanges in professional matches. Beat 281 compares your click time with that number for fun. The two tasks measure different skills.

| At the booth | Under the hood |
| --- | --- |
| One offline HTML file, no login | TypeScript, Canvas and Web Audio |
| Local leaderboard and daily CSV export | [1,130 automated rounds with zero recorded errors](endurance-1100.log) |
| One-click rematch and automatic reset | [141 passing checks](#tests-and-qa) |

<details>
<summary>Preview the gameplay without leaving GitHub</summary>

![Automated game excerpts showing the challenge, drills, daily rank and hard rematch](assets/demo.gif)

</details>

## Championship Edition

**Solo.** Click to start. When a new daily leader finishes a run, the game keeps one local sequence of score samples at 250 ms intervals. No cursor path or keystrokes are stored. The next player can compare their score with the leader at the same point in the run. The separate Flick rival still uses professional return-fire statistics. The live score builds up through each drill and lands on the drill's final score, so the gap to today's #1 means something from the first seconds. The spectator screen receives both scores via BroadcastChannel. An older score without a trace, blocked storage or an invalid trace falls back to the ordinary leaderboard.

**Face Off.** Press 2 at the title screen, then use A and L on the same keyboard, or the left and right half of a touch screen. Each player taps once to join, then waits for GO. The first valid response wins each heat. Early presses, reactions below 100 ms and responses at or after 1,200 ms do not count. Equal rounded times or two invalid attempts award no point. The match ends at 3 wins or after 5 heats. Press Escape to return. Duels do not affect solo records or operator solo counts.

**Replay and rewards.** Closing seconds bring a pulse, a strict improvement over the daily leading score triggers fireworks, and results suggest one practice goal. When a leader falls, the crowd screen stops everything for five seconds: the new name, the score and how many points the old leader lost by. Save a player edition PNG with Shift+Alt+S. Reduced-motion mode limits animation.

## How it works

**Three phases, about 20 s each:**

| Phase | What you do |
|---|---|
| FLICK | Click targets as fast as you can |
| TRACK | Hold the click on a moving target |
| GO / NO-GO | Shoot cyan, never red |

**Scoring.** Each phase is worth up to 3000 points, driven by reaction speed and accuracy; shooting a red decoy costs 250 points. Hits under 100 ms are treated as anticipation or scripted input: they award no points and are not recorded as reactions (`MIN_REACTION_MS` in `app/game/scoring.ts`).

**Juice and sound.** Combo counter with a x1.0-x3.0 display multiplier (cosmetic, scoring is unchanged), short screen shake, a fixed particle pool, a tier flash per hit (ELITE <200 ms, FAST <250, GOOD <350, OK <500), a rising-pitch combo tick, a distinct chime plus 150 ms visual slow-motion on hits under 200 ms, and a crack sound when a streak of 5+ breaks (`app/game/combo.ts`, `app/stand/audio.ts`, all WebAudio synth).

**Beat 281 ms.** Compare your median reaction time with the median time to hit back after taking damage in 8,915 GRID duels. The two tasks differ. This is a game challenge, not a measure of professional skill. The Flick opponent is fictional and samples a new time for each target from the same distribution. You see it on the field as a pink crosshair that reaches the target at exactly that time (`app/stand/rival.ts`). It never takes a target away from you or changes your points.

**Rematch.** The last score appears during the countdown and the next run. The result shows the signed point difference. Only an explicit rematch carries this target forward. A new visitor always starts at p50. After three seconds on the results screen, click REMATCH to face Hard (p25), then Elite (p10). Elite is the limit. A click outside the button returns to the start screen. After ten seconds without a choice the booth resets. Difficulty never carries over to the next visitor.

**Daily challenge and ranks.** The local date seeds the target sequence, so everyone plays the same run that day (`app/game/daily.ts`). Rank titles Bronze, Silver, Gold, Platinum, Skyline come from the average of two tiers: the score's percentile against all stored scores and the pro percentile (`app/stand/ranks.ts`). There are no logins, so the only "streak" is today's best and the number of games played today.

**Result card.** The result screen shows today's position, points, the gap to the leader and a QR code. The card is a 1200x630 canvas PNG (callsign, score, rank, median ms, pro line, date); `Shift+Alt+S` downloads it. On HTTPS, scanning the QR opens a shareable score card on the same host. Save the PNG or use the system share sheet where supported. The phone needs access to the site. The score is in the URL fragment and is explicitly unverified. It cannot write to the board. On file and HTTP, scanning returns plain score data (`BEAT281|callsign|score|rank|ms|date`) without network access.

**Operator report.** Press `Shift+Alt+O` between players for a snapshot of completed rounds, completed rematches and rounds under the displayed benchmark. Export CSV or close with Escape. The game clock keeps running. Each completed rematch also counts as a completed round. Counts are for a single booth browser and local calendar day. They exclude untouched rounds, reset with the board and do not measure unique people. Test and autoplay rounds use separate storage. Only the best 200 scores are retained per day. Lower scores show OUTSIDE TOP 200.


**Booth mode.** The attract screen rotates every 6 s through the 281 ms challenge, a pro-data fact, today’s top 10 (or the time target on a fresh board) and a target demo. GO is a cyan circle, NO-GO a red diamond with an X, TRACK a hexagon (shape plus colour). `M` or `Shift+Alt+M` mutes (remembered in `localStorage`). A player who pressed at least once and then does nothing for 20 s is returned to the attract screen. Attract and board screens carry an "Unofficial entry" notice.

**Kiosk mode.** Context menu, text selection and drag are blocked, a right click does not start a game, the screen returns to the attract loop by itself, and a hidden operator resets a game in under 100 ms (`Shift+Alt+R`). `Shift+Alt+C` pressed twice within 3 s clears today's board and operator counters, `Shift+Alt+B` opens the board window.

**Second screen.** During a run, a same-origin BroadcastChannel sends temporary score updates to the crowd view at up to 10 Hz. The screen shows time, combo and the gap to the current leader. It returns to the standings on completion or after 1.5 s without updates. Use one game station per browser profile. Open the same page with `#board` in a second window or monitor. It shows the daily top list and updates live through `BroadcastChannel` and the `storage` event (measured 32 ms over http, 29 ms over `file://`). Scores stay in `localStorage` (max 200 per day, 7 days kept).

**Pro comparison.** After a game the result screen compares your median click time with the distribution of pro return-fire times. Your median and 281 ms also race across the screen five times slower than real time, so the gap is something you see, not just read (`replayRace` in `app/stand/challenge.ts`). The metric is honest about what it is: **return-fire time**, the time from a pro first taking a gun hit from an enemy to that pro's first gun hit back on the same enemy. The data has no "enemy became visible" event, so true visual reaction time cannot be measured; this is the closest reaction-like signal in it. It is a fun proxy, not a lab test: pros answer while already in a fight, a booth player reacts from rest. Samples under 100 ms (already firing) and over 1500 ms (a new engagement) are dropped. The bundled result is n = 8,915 samples from 129 tier-1 series in 2025, median 281 ms. Full definition: [`tools/grid/METRIC.md`](tools/grid/METRIC.md).

## Architecture

```mermaid
flowchart LR
  subgraph Tools["tools/grid (offline, run by hand)"]
    G[GRID starter data<br/>kept outside the repo] --> A[aggregate.py]
  end
  A -->|numbers only| P[app/data/pro-benchmarks.json]

  subgraph App["Browser app (single HTML file)"]
    M[main.ts] --> GM[game/<br/>state machine, phases, scoring]
    M --> ST[stand/<br/>screens, audio, kiosk, leaderboard]
    P --> B[data/benchmarks.ts<br/>percentile lookup]
    GM --> ST
    B --> ST
  end

  ST -->|write score| LS[(localStorage)]
  ST -->|notify| BC{{BroadcastChannel}}
  LS --> BV[Second screen: #board]
  BC --> BV
```

- `app/game`: state machine (attract, countdown, phases, result, reset), phases, scoring, RNG.
- `app/stand`: canvas screens, procedural audio, kiosk hardening, leaderboard.
- `app/data`: the bundled aggregate and the percentile lookup.
- `tools/grid`: Python script that turns raw GRID data into the aggregate (stdlib only).

## Run locally

```sh
npm i
npm run dev      # dev server
npm run build    # type-check + single-file build -> dist/index.html
npm test         # Vitest unit tests
npm run e2e      # Playwright (build first: npx vite build)
```

The build is one self-contained `dist/index.html` (about 63 kB, 26 kB gzipped) that also runs from `file://`. Open it with `#board` appended for the second screen. Python tests: `python3 -m unittest discover tools/grid`.

## Stack

TypeScript, Vite (with `vite-plugin-singlefile`), Canvas 2D, Web Audio (procedural sound), Vitest + jsdom, Playwright, Python 3 for the data tool. No runtime dependencies, no external fonts or CDNs, no network requests.

## Tests and QA

All checks ran on the current build. The live-score test replays a whole round and compares what the player sees with the final total.

| Check | Result |
|---|---|
| Vitest unit tests | 99/99 |
| Python `unittest` (tools/grid) | 12/12 |
| Playwright E2E (HTTP, simulated HTTPS and `file://`) | 30/30 |
| `tsc --noEmit` | clean |
| External requests during endurance test | 0 |
| Operator reset mid-game (earlier build) | 76 ms (http) / 68 ms (file) |

**1,100-round endurance target.** The [test log](endurance-1100.log) records 1,130 consecutive automated rounds in 159 s with zero recorded errors. The simulation kept running during the final three-second frame sample. Headless Chromium ran the autoplay input driver at 500× game time. We forced garbage collection before each sampling window. JS heap measured 1.10, 1.70 and 1.72 MB. Three samples recorded 61 DOM nodes, 10 listeners and 60.3 FPS. The board stayed at 200 entries while the independent daily counter passed 1,100. An accelerated test cannot measure visitor engagement or full-day reliability.

Repeated on the current build: [1,131 rounds, test passed](endurance-current.txt).

To repeat after building, run `ENDURANCE_GAMES=1100 ENDURANCE_SPEED=500 npm run e2e -- endurance.spec`. Normal mouse play always runs at 1×.

 

## GRID data and licence

Pro benchmarks come from the GRID starter data supplied for the hackathon. **Only aggregates are committed**: `app/data/pro-benchmarks.json` holds the sample count, a metric label, a source label and 101 quantiles, nothing else. No raw rows, player names, match ids or excerpts are in this repository, and `.gitignore` excludes the data directory and raw formats. The data licence ends with the hackathon; do not reuse the data afterwards.

To regenerate (after cloning the GRID starter data outside this repo, see [`tools/grid/README.md`](tools/grid/README.md)):

```sh
export STL_DATA_DIR=/path/to/grid-data
python3 tools/grid/aggregate.py --event-filter 'VCT|Masters'
```

Without that file the game runs in a neutral mode with no pro comparison.

## Development notes

Built with WebStorm for the *Cloud9 × JetBrains Sky’s The Limit* hackathon in the **Event Mini Game** category. The [workflow case study](AI_SHOWCASE.md) follows a leaderboard test that passed while four requested cases were still missing.

## Author and licence

Aleksandar Dimitrov ([github.com/Alexdim06](https://github.com/Alexdim06)). Released under the [MIT License](LICENSE).
