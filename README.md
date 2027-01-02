# Beat 281

*Previously named Skyline Reflex. Unofficial entry for Cloud9 × JetBrains Sky’s The Limit 2026, Event Mini Game.*

**[▶ Play now](https://alexdim06.github.io/beat-281/)** · **[See both screens, a bot plays](https://alexdim06.github.io/beat-281/?both)** · [Watch the film, 2:27](https://youtu.be/JPcYsxbncyU) · [Open the second screen](https://alexdim06.github.io/beat-281/#board) · [Download the one file](https://github.com/Alexdim06/beat-281/releases/latest) · [For judges](JUDGES.md)

[![Beat 281: they shoot first, can you hit back? Play it in the browser](assets/video-cover.png)](https://alexdim06.github.io/beat-281/)

**They shoot first. How fast do you hit back?** Beat 281 is a roughly 90-second booth game: one mouse, no login, one offline HTML file. A robot leans out of a window and fires at you. Your answer is timed and raced against the median professional: **281 ms**.

## For judges: where each criterion lives

| Criterion | Short answer | Proof |
| --- | --- | --- |
| **Technology, JetBrains tools** | **Junie** built The Call from the match data to the crowd screen: 43 more TypeScript tests, 16 more Python tests. Then it wrote the rules of the building with 281 windows, and stopped twice before the first line because my idea had holes. **WebStorm** runs the tests and its inspections cover `app/`. **Air** made two scoped edits and caught a wrong number in this README | [The full story, with what went wrong](AI_SHOWCASE.md), [every request to Junie](docs/jetbrains/requests), [its project rules](.junie/AGENTS.md) |
| **Design** | A complete loop: attract screen, three rounds, The Call, verdict, reset for the next visitor. A second screen for the crowd, where every round lights one of 281 windows | [Play it](https://alexdim06.github.io/beat-281/), [both screens in one window](https://alexdim06.github.io/beat-281/?both) |
| **Impact** | One plays, the queue takes part: The Call appears on the crowd screen, so everybody can shout an answer, and it calls out when a player passes today's #1. About 90 seconds each, no login, works offline, staff counters and CSV export. No field trial yet | [1,128 rounds in a row](endurance-current.txt) |
| **Idea** | The opponent is a measured number: 281 ms, the median of 8,915 professional exchanges | [How it is measured](tools/grid/METRIC.md) |
| **Presentation** | The film shows the whole loop | [Film, 2:27](https://youtu.be/JPcYsxbncyU), [two-minute path](JUDGES.md) |

## The game

| Round | What you do | What it feels like |
| --- | --- | --- |
| **1. Entry** | Shoot every hostile in fifteen windows | A pink sight, the simulated pro, races you to each one |
| **2. Drone** | Hold the button and stay on the drone | Smooth aim, until it blows up |
| **3. Hit Back** | They shoot first. You answer. Spare the blue team | The 281 ms question |
| **The Call** | Choose the true percentage in three pro-round situations | Read the game |

![The Call: two attackers against three defenders, the device is armed. 19% or 31%?](docs/jetbrains/the-call.jpg)

**Why 281 ms?** In GRID match data I measured the time from a pro taking a hit to that pro's first hit back on the same enemy. Across 8,915 exchanges the median is 281 ms. It is a target to have fun with, not a lab test.

| At the booth | Under the hood |
| --- | --- |
| Works with the network cable out | TypeScript, Canvas and Web Audio, no runtime dependencies |
| Local leaderboard, crowd screen, daily CSV export | [1,128 automated rounds in a row, zero recorded errors](endurance-current.txt) |
| One-click rematch, automatic reset | [237 passing checks](#tests-and-qa) |
| Two-player duel on one keyboard | Every room, robot and sound is [made in code](#art-and-sound-made-in-code) |

<details>
<summary>See it move without leaving GitHub</summary>

![Short clips from the film: the title screen, the three rounds and the crowd screen](assets/demo.gif)

</details>

## What happens at the booth

**Solo.** Click to start. When a new daily leader finishes a run, the game keeps one local sequence of score samples at 250 ms intervals. No cursor path or keystrokes are stored. The next player can compare their score with the leader at the same point in the run. The simulated pro in Entry and Hit Back still uses professional return-fire times. The live score builds up through each drill and lands on the drill's final score, so the gap to today's #1 means something from the first seconds. The spectator screen receives both scores via BroadcastChannel. An older score without a trace, blocked storage or an invalid trace falls back to the ordinary leaderboard.

**Face Off.** Press 2 at the title screen, then use A and L on the same keyboard, or the left and right half of a touch screen. Each player taps once to join, then waits for GO. The first valid response wins each heat. Early presses, reactions below 100 ms and responses at or after 1,200 ms do not count. Equal rounded times or two invalid attempts award no point. The match ends at 3 wins or after 5 heats. Press Escape to return. Duels do not affect solo records or operator solo counts.

**Replay and rewards.** Closing seconds bring a pulse, a strict improvement over the daily leading score triggers fireworks, and results suggest one practice goal. The crowd screen also calls it the moment a player passes today's #1 in mid-round. When a leader falls, the crowd screen stops everything for five seconds: the new name, the score and how many points the old leader lost by. Save a player edition PNG with Shift+Alt+S. Reduced-motion mode limits animation.

## How it works

**Scoring.** Each round lasts 20 s and is worth up to 3,000 points, from speed and accuracy. The Call adds up to 900 points, for a maximum of 9,900. In Hit Back, shooting a blue teammate costs 250 points and a stray shot costs 50. Hits under 100 ms count as anticipation or a script: no points, and not recorded as a reaction (`MIN_REACTION_MS` in `app/game/scoring.ts`).

**The Call.** Each question is one of 46 situations: attackers and defenders still alive, device armed or not. The real number is how often the attackers went on to win that round in the 2025 match data, and every situation was seen in at least 300 rounds. The other number is a decoy, 30, 20 and then 12 points away. You have four seconds (`app/game/call.ts`, [test](app/game/call.test.ts)).

**Hit Back.** A hostile appears in one of nine windows near the centre and fires at that same moment. The wait before it is 0.7 to 2 seconds, shortening a little as the round goes on, so the shot has to surprise you. A quarter of the figures are on your team and must be left alone. The time shown on the result is the median of these answers only, because this is the round that asks the same kind of question as the match data (`app/game/phases.ts`, [test](app/game/hitback.test.ts)).

**The simulated pro.** A pink sight glides to each hostile and gets there after a time drawn from the same professional distribution. The header counts who shot first. It is a fictional opponent: it never takes a target away and never changes your points (`app/stand/rival.ts`).

**Feel.** Recoil, muzzle flash, tracers, impact flash, a combo counter up to x3.0 (cosmetic, scoring is unchanged), a rating per hit (ELITE under 200 ms, FAST under 250, GOOD under 350, OK under 500) and a short slow motion on hits under 200 ms.

**Rematch.** The last score appears during the countdown and the next run. The result shows the signed point difference. If your median got faster, the verdict says by how many milliseconds. Only an explicit rematch carries this target forward. A new visitor always starts at p50, where the pro's times come from the middle of the distribution (p30 to p70). After three seconds on the results screen, click REMATCH to face Hard (around p35), then Elite (around p25). Elite is the limit: the fastest tenth of pro times is under 125 ms, which nobody can see and click. A click outside the button returns to the start screen. After fifteen seconds without a choice the booth resets. Difficulty never carries over to the next visitor.

**Daily challenge and ranks.** The local date seeds the target sequence, so everyone plays the same run that day (`app/game/daily.ts`). Rank titles Bronze, Silver, Gold, Platinum, Skyline come from the average of two tiers: the score's percentile against all stored scores and the pro percentile (`app/stand/ranks.ts`). With fewer than five stored scores only the reaction counts, and the screen says REACTION TIER. There are no logins, so the only "streak" is today's best and the number of games played today.

**Result card.** The result screen shows today's position, points, the gap to the leader and a QR code. The card is a 1200x630 canvas PNG (callsign, score, rank, median ms, pro line, date); `Shift+Alt+S` downloads it. On HTTPS, scanning the QR opens a shareable score card on the same host. Save the PNG or use the system share sheet where supported. The phone needs access to the site. The score is in the URL fragment and is explicitly unverified. It cannot write to the board. On file and HTTP, scanning returns plain score data (`BEAT281|callsign|score|rank|ms|date`) without network access.

**Operator report.** Press `Shift+Alt+O` between players for a snapshot of completed rounds, completed rematches and rounds under the displayed benchmark. Export CSV or close with Escape. The game clock keeps running. Each completed rematch also counts as a completed round. Counts are for a single booth browser and local calendar day. They exclude untouched rounds, reset with the board and do not measure unique people. Test and autoplay rounds use separate storage. Only the best 200 scores are retained per day. Lower scores show OUTSIDE TOP 200.


**Booth mode.** The attract screen rotates every 6 s through the playable title screen, a chart of the pro answers with the 281 ms line in it, and today’s top 10. On a phone or a touch screen the texts say tap, not click. On the title screen visitors can warm up on the drone before they start. Hostiles and teammates differ in shape and posture as well as colour. `M` or `Shift+Alt+M` mutes (remembered in `localStorage`). A player who pressed at least once and then does nothing for 20 s is returned to the attract screen. Attract and board screens carry an "Unofficial entry" notice.

**Kiosk mode.** Context menu, text selection and drag are blocked, a right click does not start a game, the screen returns to the attract loop by itself, and a hidden operator resets a game in under 100 ms (`Shift+Alt+R`). `Shift+Alt+C` pressed twice within 3 s clears today's board and operator counters, `Shift+Alt+B` opens the board window.

**Second screen.** During a run, a same-origin BroadcastChannel sends temporary score updates to the crowd view at up to 10 Hz. The screen shows time, combo and the gap to the current leader. It returns to the standings on completion or after 1.5 s without updates. Use one game station per browser profile. Open the same page with `#board` in a second window or monitor. It shows the daily top list and updates live through `BroadcastChannel` and the `storage` event (measured 32 ms over http, 29 ms over `file://`). Scores stay in `localStorage` (max 1,000 per day, more than one mouse can play in 24 hours; 7 days kept).

**Both screens in one window.** Add [`?both`](https://alexdim06.github.io/beat-281/?both) to the address and the player's screen and the crowd screen stand side by side. A bot starts to play at normal speed, with its scores on a separate test board; one button hands the game to you. It is meant for anybody who has one monitor and two minutes ([`both.ts`](app/stand/both.ts)).

**Light the building.** Next to the top ten stands a dark building with 281 windows. Every finished round lights one: blue, or gold if the median was under 281 ms. The crowd screen shows each new light with the callsign, and the light on the roof is kept for round 281. So a visitor who will never reach the top ten still leaves something behind, and the queue has a goal for the day. Rules by Junie in [`building.ts`](app/game/building.ts), drawing in [`tower.ts`](app/stand/tower.ts).

<p align="center"><img src="docs/jetbrains/building-light.jpg" alt="Crowd screen: RUBY-FOX-42 lights window 47 of 281 in gold, with 243 ms" width="720"><br><sub>Test data, not real visitors.</sub></p>

**Pro comparison.** After a game the result screen compares your median click time with the distribution of pro return-fire times. The result opens with that answer alone: your median and 281 ms race across the whole screen, five times slower than real time, and then it says who hit back faster. The points come after it (`drawVerdict` in `app/stand/screens.ts`). The metric is honest about what it is: **return-fire time**, the time from a pro first taking a gun hit from an enemy to that pro's first gun hit back on the same enemy. The data has no "enemy became visible" event, so true visual reaction time cannot be measured; this is the closest reaction-like signal in it. It is a fun proxy, not a lab test: pros answer while already in a fight, a booth player reacts from rest. Samples under 100 ms (already firing) and over 1500 ms (a new engagement) are dropped. The bundled result is n = 8,915 samples from 129 tier-1 series in 2025, median 281 ms. Full definition: [`tools/grid/METRIC.md`](tools/grid/METRIC.md).

**Cloud9's five.** The result screen also shows the 2025 VCT Americas line-up, mitch, neT, OXY, v1c and Xeppaa, each with their own median by the same definition (266 to 301 ms, 124 to 153 exchanges each). Beat one and the name turns gold. The five are listed alphabetically and never ranked: with samples this small their medians are too close to say who is faster. These are the players of the 2025 season, not a current roster. Names appear as plain text, with no logos and no endorsement.

## Art and sound, made in code

There are no downloaded models, textures or sound files. The building with its fifteen rooms, the robots, the drone, the weapon and the hands are modelled by the Python scripts in [`tools/art`](tools/art) (about 540 lines) and rendered in Blender 5.2, then packed as WebP pictures into the one HTML file. The weapon has 36 pre-rendered angles and the title robot turns its head through 36, so slow mouse movement stays smooth. Every shot, hit and countdown is synthesised while you play by [`app/stand/audio.ts`](app/stand/audio.ts).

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

The build is one self-contained `dist/index.html` (about 2.7 MB, almost all of it pictures) that also runs from `file://`. Open it with `#board` appended for the second screen. Python tests: `python3 -m unittest discover tools/grid`.

## Stack

TypeScript, Vite (with `vite-plugin-singlefile`), Canvas 2D, Web Audio (procedural sound), Vitest + jsdom, Playwright, Python 3 for the data tool. No runtime dependencies, no external fonts or CDNs, no network requests.

## Tests and QA

All checks ran on the current build. GitHub repeats the type check, the build, the unit tests and the data tests on every push ([test.yml](.github/workflows/test.yml)); the browser tests take about nine minutes and are run by hand. The live-score test replays a whole round and compares what the player sees with the final total.

| Check | Result |
|---|---|
| Vitest unit tests | 173/173 |
| Python `unittest` (tools/grid) | 30/30 |
| Playwright E2E (HTTP, simulated HTTPS and `file://`) | 34/34 |
| `tsc --noEmit` | clean |
| External requests during endurance test | 0 |
| Operator reset mid-game (earlier build) | 76 ms (http) / 68 ms (file) |

**1,100 rounds in a row.** The [latest log](endurance-current.txt) records 1,128 consecutive automated rounds with zero recorded errors, played by an automated input driver at 500x game time in headless Chromium. JS heap measured 1.33, 2.15 and 2.21 MB at the start, middle and end, with 52 DOM nodes, 10 listeners and about 60 FPS in all three samples. The run was repeated on 2 January 2027 with the current build: 1,123 rounds, zero recorded errors, heap 1.29, 2.47 and 2.24 MB, 49 to 54 FPS on a busy laptop. An [earlier log](endurance-1100.log) belongs to the previous version of the game. An accelerated test shows that the software holds up. It does not measure visitors or a real eight-hour day.

To repeat after building, run `ENDURANCE_GAMES=1100 ENDURANCE_SPEED=500 npm run e2e -- endurance.spec`. Normal mouse play always runs at 1×.

 

## GRID data and licence

Pro benchmarks come from the GRID starter data supplied for the hackathon. **Only aggregates are committed**: `app/data/pro-benchmarks.json` holds the sample count, a metric label, a source label and 101 quantiles. `app/data/cloud9-lineup.json` holds one median and one sample count for each of five Cloud9 players. `app/data/pro-calls.json` holds a round count and a win percentage for each of the 46 situations in The Call. No raw rows, match ids or excerpts are in this repository, and `.gitignore` excludes the data directory and raw formats. The data licence ends with the hackathon; do not reuse the data afterwards.

To regenerate (after cloning the GRID starter data outside this repo, see [`tools/grid/README.md`](tools/grid/README.md)):

```sh
export STL_DATA_DIR=/path/to/grid-data
python3 tools/grid/aggregate.py --event-filter 'VCT|Masters'
python3 tools/grid/aggregate.py --event-filter 'VCT|Masters' --team Cloud9 --label 'VCT Americas' --out app/data/cloud9-lineup.json
python3 tools/grid/calls.py --event-filter 'VCT|Masters'
```

Without that file the game runs in a neutral mode with no pro comparison.

## Development notes

Junie wrote The Call from start to finish. The game was tested and reviewed in WebStorm with Junie and JetBrains Air for *Cloud9 × JetBrains Sky’s The Limit*, **Event Mini Game** category. The full story, including the moment a green test suite hid missing work: [AI_SHOWCASE.md](AI_SHOWCASE.md).

## Author and licence

Aleksandar Dimitrov ([github.com/Alexdim06](https://github.com/Alexdim06)), a university student who works alone. Released under the [MIT License](LICENSE).
