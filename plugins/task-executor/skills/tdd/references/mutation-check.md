# Targeted mutation

If a test might pass despite a specific bug, try that bug in isolation.
For example, change `<` to `<=` at a limit, skip a state update, or return a default instead of a calculated value.

Use a disposable copy or a reversible local edit within scope.
Protect existing work and remove only your temporary change, even if the run fails.

Run the relevant tests and look for a failure that exposes the bug.
If they still pass, check whether the mutation actually changes required behavior before strengthening the test.
Confirm the tests pass without the mutation.
