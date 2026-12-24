# Request 4b: yes

Change that assertion in `app/stand/call.test.ts`: after the reveal the crowd prompt must be gone. Change the sentence `TRUE IN` to `COUNTED IN` in `app/stand/call.test.ts` and `e2e/call.spec.ts`, and keep the checks that the sentence is absent before the reveal, with the new words.

I looked at the pictures. The empty places work: you see who is missing before you read anything. Two small things in `app/stand/call.ts`:

1. The ledge should look like something to stand behind: make it 40 units high with a slightly lighter top, and leave the thin light on the edge.
2. Move the word ATTACKERS and the word DEFENDERS to the middle of their ledges (x 400 and 1200).

Then finish. Build, run the unit tests and `e2e/call.spec.ts`.
