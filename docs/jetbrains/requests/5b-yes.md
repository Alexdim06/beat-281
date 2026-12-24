# Request 5b: yes

Yes. The test at `app/game/state-call.test.ts:58` was written together with THE CALL and it locks the bug in. Change it so it expects THE CALL to finish and the run to be kept. If other tests in that same file only describe `callEndsBeforeIdle`, you may adapt them in the same way; name each one. Tests in other files stay as they are, except the one line in `e2e/features.spec.ts:219` from request 5.

Now do request 5, build, and run the four scenarios. They play in real time, so run them in parallel.
