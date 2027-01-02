---
name: tdd
description: >-
  Implement changes through red-green-refactor or add tests that catch regressions in working code.
  Use when asked to work test-first or to add tests to existing code.
---

# Implement through TDD

Test what callers and external systems observe: results, errors, persisted state, and required effects.
A good test fails for a plausible regression and still passes when the implementation changes but the contract holds.
Cover success, important boundaries, failure paths, and existing behavior at risk.
Derive expected results independently of the implementation and its helpers.
Group related tests or parameterize cases when that makes failures easy to diagnose.

See [test quality](references/test-quality.md) if the right assertion is unclear and [mocking](references/mocking.md) if a dependency needs isolation.

## New behavior and bug fixes

**Red.** Before implementing the change, write and run tests that demonstrate what's missing.
Count red only when the test's own assertion fails because the behavior is missing.
Resolve setup, import, or fixture errors first.
If a new symbol is missing, a minimal declaration can let the assertion run.
If a test already passes, check whether it misses the defect or describes existing behavior.

**Green.** Make the smallest correct change that meets the requirement, preserving unrelated behavior.
Run the tests and confirm they pass without weakening expectations.

**Refactor.** Simplify where useful while preserving behavior and keeping tests green.
When replacing or removing checks, keep coverage for regressions that would still violate the contract.
Return to red for new behavior.

## Adding tests to working code

Write characterization tests for the behavior callers rely on, preserving the working implementation.
Run them to show they reject a plausible incorrect result and pass against the original code.
For example, substitute a wrong return value in an isolated run and observe the assertion fail.

## Verification and reporting

Choose how often to run focused or broader checks based on risk, feedback speed, and cost.
If it's unclear whether a test catches a specific bug, consider a [targeted mutation](references/mutation-check.md).
Stay within scope and preserve user work.
Check the target and side effects of potentially destructive validation.
Get explicit authorization before deploying or changing shared or remote state.

Reuse results that still apply.
Stop when the affected suite and required checks pass on the finished change and the evidence covers the requested behavior.

When deterministic automated testing is impractical, explain why and use the strongest available alternative, such as a controlled manual reproduction.
Summarize observed failures and passing results, including the affected suite, and identify any gaps.
Label evidence as new-behavior coverage, regression coverage, or manual verification.
