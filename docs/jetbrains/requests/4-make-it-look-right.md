# Request 4: I played it, now make it look right

The logic is right and I can read it from two metres. I took screenshots of every moment. This is what I would not show at a booth:

1. **The robots are tiny and float in the air.** They were drawn for windows, so their legs are cut off. Draw them about 1.7 times larger (radius near 48), closer to the middle, standing behind a low barricade that hides the cut: a dark ledge with a thin light on its upper edge, cyan on the left and orange on the right. Five must still fit on each side without touching the centre.
2. **Show who is missing.** Each side always has five places. A robot that is out leaves an empty place: a faint outline, no sprite. So "1 against 2" reads as one of five against two of five, without reading.
3. **The device.** Between the teams, instead of the two arrows, draw a small device of our own design (simple shapes, no copy of any game): dark and still when not armed, gold with a slow pulse when armed. No pulse under `reduced()`.
4. `TRUE IN 550 PRO ROUNDS` sounds as if it was true 550 times. Say `COUNTED IN 550 PRO ROUNDS`.
5. **The points.** When the player is right, show `+273` in gold in the green button for the rest of the slot.
6. **Sound.** Right uses `sfx.perfect()`, wrong uses `sfx.miss()`, no answer uses nothing. Once per call. Look at how `main.ts` plays sounds and stay with that.
7. On the crowd screen `SHOUT IT: LEFT OR RIGHT?` disappears once the answer is shown.
8. On the result screen the box THE CALL gets a third line like the other three: `2 OF 3 RIGHT`.

Keep the text sizes, the buttons and the timing. There are 143 TypeScript tests and 32 browser scenarios now. If an existing test checks a sentence that changes here, you may change that sentence in it.
