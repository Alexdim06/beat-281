# Green is not done

**How ten passing tests changed the way I work with AI** · Beat 281 · Best AI-Powered Workflow Story

I asked Junie for four new tests. It ran the suite, everything passed, and it told me so.

Then I counted. There had been ten tests before. There were ten tests after.

This is the story of that number, of the bug that got past 95 green tests a few days later, and of the four rules I now use whenever an AI agent says "done". With those rules written into the project, Junie then built a whole new round, and stopped to ask when my request did not fit the code.

| | Tool | What I asked for | What went wrong | What caught it |
|---|---|---|---|---|
| 1 | **Junie** in WebStorm | Four new leaderboard tests | It rewrote two old ones instead | Counting tests before and after |
| 2 | **WebStorm** test runner | A live race against today's leader | 95 tests green, score still wrong | One test that plays a whole round |
| 3 | **JetBrains Air** | Two small, scoped edits | My README was out of date | A question I put inside the request |
| 4 | **Junie** in the terminal | A new round, from the match data to the crowd screen | My requests, three times | Junie stopping, a second count, 2,000 simulated runs |
| 5 | **Junie** in the terminal | A building with 281 windows for the crowd screen | 163 tests green, the lights made a diagonal line | Looking at the picture |

## 1. Ten before, ten after

Beat 281 is a shooting game for an event booth. A busy booth is hard on a leaderboard: saved data can be damaged, two visitors can tie, midnight passes, and after 200 scores the list is full. I wanted a test for each.

I opened Junie in WebStorm and wrote, in Bulgarian:

![The request typed into Junie](docs/jetbrains/closeup-1-junie-request.png)

> *In `app/stand/leaderboard.test.ts` add tests for: a corrupt value in localStorage, sorting on a tie, rollover between days and the limit of 200 entries. Do not change `leaderboard.ts`.*

Junie answered with a pass: 10 out of 10.

![Junie reports 10 of 10 tests passing, with 18 lines added and 2 removed](docs/jetbrains/closeup-2-junie-ten-tests.png)

Nothing in that report is false. The tests ran and they passed. The clue is the small red **-2** in the corner. Lines had been *removed* from a file I only wanted to grow. Two of my old tests had been rewritten to cover the new cases, so the total never moved.

My request was the weak part. I had said what to test. I had not said how many tests there should be at the end, or that the old ones must survive.

I asked again, for four **new** tests, with every old test kept:

![Junie reports 14 of 14 tests passing and confirms leaderboard.ts has no changes](docs/jetbrains/closeup-3-junie-fourteen-tests.png)

**Fourteen.** Ten old, four new, and `leaderboard.ts` untouched. The 18 removed lines here match the 18 that the first attempt had added. The whole project went to 48 passing tests with a clean type check ([terminal](docs/jetbrains/webstorm-terminal-48-tests.png)).

## 2. Ninety-five green tests and a broken race

The best idea in the game is also the easiest to get wrong. Once a visitor sets the best score of the day, everybody after that races them *second by second*. At 30 seconds you see your score against the score the leader had at 30 seconds.

All 95 tests passed. The screen looked right. Then we read the score samples saved by one automated round.

In the first seven seconds of scoring, the "live" score fell **nine times**, once by **750 points in a quarter of a second**. It was a running average. One fast hit showed full marks, and from there it could only go down. The race looked exciting and meant nothing.

So the missing test was written. It does not check a formula. It plays an entire round, hits every target, and watches the number *the player sees*. The number must build up, never drop sharply, and land on the final score. In WebStorm it failed at once:

![WebStorm: 1 test failed, 95 passed. Expected 109 to be less than 60](docs/jetbrains/closeup-4-webstorm-red.png)

A 109-point drop, because a target that had only just appeared was already counted as a miss. Two small changes in [`state.ts`](app/game/state.ts) and [`phases.ts`](app/game/phases.ts) fixed the cause:

![WebStorm: 96 tests passed](docs/jetbrains/closeup-5-webstorm-green.png)

Now, when the crowd screen says you are 26 points ahead, you are. Full screens: [red](docs/jetbrains/webstorm-live-score-red.jpg), [green](docs/jetbrains/webstorm-live-score-green.jpg). The test is [`championship.test.ts`](app/game/championship.test.ts).

## 3. Small jobs, sharp edges

JetBrains Air got the jobs where the danger is touching too much.

**The label.** The result screen showed the data source in database language. I asked Air to show it as "GRID pro data 2025", and to change only the text and its test, never the numbers. Air changed exactly two files, `screens.ts` and `screens.test.ts`. The benchmark file was not touched ([request](docs/jetbrains/air-task2-grid-label.webp), [48 of 48 tests](docs/jetbrains/air-task2-tests-48.webp)).

**The rule.** An answer faster than 100 ms is a guess or a script, so the game gives it no points. I asked Air to document that in the README without changing code. This time I added a question to the request: *if the number of tests in the README is different, tell me*. It was different. The README said 41 and the project had 48. Air reported it and left the decision to me ([answer](docs/jetbrains/air-task3-readme.webp)).

The useful part of that request was one extra line. It asked the agent to look for *my* mistake.

## The four rules

1. **Ask for a number.** "Add tests" can end anywhere. "Ten now, fourteen after" can be checked in one second.
2. **Name what must not change.** Then look at the red lines in the diff first. Removed lines tell you more than added ones.
3. **Test what the player sees.** Play the whole round, not only the formula inside it.
4. **Give the agent a question, not only a task.** "Tell me if this does not match" costs one line.

As a request you can copy:

```text
In <test file> add <N> NEW tests for: <case 1>, <case 2>, …
Keep every existing test exactly as it is. Do not change <production file>.
There are <X> tests now. There must be <X + N> at the end.
Tell me the count before and after, and list every file you changed.
If anything I wrote here does not match the code, tell me instead of fixing it.
```

## What the rules did next

On 23 December the third round was replaced with **Hit Back**, where robots shoot first and you answer. Its [test](app/game/hitback.test.ts) follows rule 3. It plays twenty different rounds and checks what a visitor would feel: only enemies shoot, always from a window near the centre, and never on a rhythm you could learn.

The same habit, looking at what the player sees, caught one more problem during the filming. No unit test could have failed on it: the drone round said **HOLD FIRE ON THE DRONE**. In English that means *do not shoot*. It now says *Hold the button, keep shooting the drone*.

These steps were done with other AI coding agents, outside the JetBrains tools.

## Back to Junie, with the rules

On the evening of 23 December I gave Junie the request from above, filled in for the booth counters: three new tests, 105 now, 108 at the end, every old test kept, `operator.ts` untouched. The cases were broken saved data, impossible numbers and yesterday's counts.

One request was enough. **105 before, 108 after, 25 lines added, none removed**, one file changed. Then I had the date check in `operator.ts` taken out for a moment, to see whether the new tests notice. They did. The check is back, and all 108 pass.

![Junie reports 9 booth tests and 108 in total, one file changed, 25 lines added and 0 removed](docs/jetbrains/closeup-7-junie-108.jpg)

![The WebStorm test runner: 108 tests passed](docs/jetbrains/closeup-8-webstorm-108.jpg)

In section 1 the same kind of job took two requests and a recount.

## Then Junie built a round

On 24 December I moved the four rules out of my requests and into the project: [`.junie/AGENTS.md`](.junie/AGENTS.md). Junie reads that file before every job. Rule 4 says: *say when I am wrong*.

Then I gave Junie, this time from the terminal, the biggest job so far. **The Call** is the new last step of the game. It shows a situation from professional matches, such as two attackers against three defenders with the device armed. How often do the two win? One number is real. The other is a decoy.

![The Call: two attackers against three defenders, the device is armed, 19% or 31%](docs/jetbrains/the-call.jpg)

Junie wrote the counting script, the rules, the drawing, the sound cues, the crowd screen and the tests. Every request is in the repository, in order: [`docs/jetbrains/requests`](docs/jetbrains/requests).

**The count.** A percentage that nobody checks is only a claim. So the same rounds were counted twice, by two scripts that did not know about each other. They disagreed. Junie's was right: the other one had missed players who eliminate themselves. The comparison also showed a hole in *my* request. In some rounds the feed credits the arming to the team and not to a player, and both scripts had skipped those. After the fix, all 46 situations match, to the last round.

**The first stop.** My rules said that every file in `app/game` is pure. Junie read them, looked at the code, changed nothing and answered that two files are not. The rule was wrong. I [corrected it](docs/jetbrains/requests/2b-go-on.md).

**The idea that did not survive.** My first version compared two teams with two others. Junie built exactly that, and its tests passed. Then 2,000 runs were simulated. In 44% of the calls nobody had to think, and a visitor had four seconds to read four team sizes. I [threw my idea away](docs/jetbrains/requests/2c-one-picture.md): one picture, one question, two numbers.

**The second stop.** Connecting the round to the game would break old tests that said "at most 9,000 points" and "at most 80 seconds". Junie could have edited them quietly. In section 1 it did exactly that. This time it stopped, named them and [asked](docs/jetbrains/requests/3b-yes.md).

**The bug that every small test missed.** Junie's report ended with an honest line: *the full browser suite was not rerun*. So it was run. 28 passed, 4 failed. A visitor who only watched The Call, without touching the mouse, was taken for someone who had left, and lost the whole run a second before the result. There was even a unit test that expected this. Junie asked before changing it, showed the new test fail first, and [fixed the cause](docs/jetbrains/requests/5-the-full-run.md).

**A second pair of eyes.** On 24 December WebStorm's own inspections ran over `app/`. No errors, 23 small notes, most of them about spelling in comments. One was worth a change: a field that can be `readonly`.

| | Before | After |
|---|---|---|
| TypeScript tests | 109 | 152 |
| Python tests | 14 | 30 |
| Browser scenarios | 30 | 32 |

Some of the tests for my first version of the rules were rewritten along the way, because I asked for it. The requests say which.

## 167 green tests and a diagonal line

On 27 December I wanted something for the visitors who never reach the top ten. **A building with 281 windows** on the crowd screen, dark in the morning. Every finished round lights one window: blue, or gold if you beat 281 ms. Junie got [the rules](docs/jetbrains/requests/6-light-the-building.md), not the drawing.

**It did not write a line.** It answered that my idea breaks: the leaderboard keeps 200 scores and drops the lowest, so windows would go dark again and change places. True. A round takes 90 seconds, so one mouse cannot play more than 960 in a day, and [the limit became 1,000](docs/jetbrains/requests/6b-a-day-has-960-rounds.md).

**It stopped again**, with a third test that I had missed, and [two fair questions](docs/jetbrains/requests/6c-three-answers.md). Then it wrote the rules and nine tests. All 163 were green. One of them was called *spreads the first windows*.

Then I put it on the screen (left):

![Left: the first 46 windows form one diagonal line. Right: the same rounds after the fix, spread over the building](docs/jetbrains/building-before-after.jpg)

A step of 107 spreads the numbers from 0 to 280 very well. On a wall with 14 windows per floor it draws a line. The test checked numbers. The crowd sees a wall.

My request had said "spread over the whole building" and not how to measure it. So [the next one did](docs/jetbrains/requests/6d-the-picture-says-no.md): no two neighbours among the first 20 lights, every quarter of the building gets its share, no long lines, and the light on the roof comes last. Junie wrote these four as tests first, and all four failed: touching lights, an empty quarter, a line of eight, and the roof already lit in round 22. Then it changed the order. 163 before, 167 after, no older test touched.

**A picture is a test too.** You only have to write down what is wrong with it.

**One more, from the same day.** The full browser run failed in a place nobody had touched: no blue teammate ever appeared in Hit Back. Everyone gets the same targets on the same date, and that date had drawn none after the first hostile. A count over the next 365 dates found 34 days with no teammate at all. The unit tests used fixed seeds, so they could not see the calendar. Now every day opens with a hostile and has at least one teammate, and test number 168 checks 3,000 days.

## Check it yourself

Open the repository in WebStorm. The run configurations [`All tests` and `Build`](.idea/runConfigurations) are included.

| Check | Today |
|---|---|
| `npm test` | 173 tests |
| `python3 -m unittest discover tools/grid` | 30 tests |
| `npm run build && npm run e2e` | 34 browser scenarios |
| Automated rounds in a row | [1,128, zero recorded errors](endurance-current.txt) |

The older screenshots above keep their original counts: 10, 14, 48, 95 and 96.

## The honest part

- I am one person. I chose the idea, the rules and what to throw away. AI coding agents wrote most of the code, the tests and the art scripts.
- The first version was written outside a JetBrains IDE. WebStorm, Junie and Air came in later, for testing, review and the scoped edits shown here. The Call is the first part of the game that Junie wrote from start to finish.
- Another AI coding agent helped me write the requests for The Call and check the answers. Junie ran from the terminal, without a connection to the open IDE.
- The page that shows [both screens in one window](README.md#how-it-works) was added in January with other AI coding agents, outside the JetBrains tools.
- I did not measure hours saved, and I did not use the WebStorm profiler.
- The automated rounds show that the software holds up. No real visitors have played it at a booth yet.

If you keep one thing from this page, keep the count. **Green tells you the tests passed. It does not tell you they are the tests you asked for.**
