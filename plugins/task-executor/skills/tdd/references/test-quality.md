# Test quality

A test can use the public API and still miss a bug or break during a refactor.
For example, suppose checkout must charge $25 exactly once and return a receipt.

- A truthy receipt can hide a $24 charge or a duplicate charge.
- A spy on the payment gateway can verify the amount and count because the customer observes both.
- A spy on a private pricing helper would fail if the helper were inlined, even with the correct charge.

If a fixture, helper, or snapshot changes, consider which bugs the revised test would let through.
For example, replacing a balance snapshot with a precise error assertion can lose protection against debiting an account after a failed payment.

Use expectations from a specification, a worked example, or a known good result.
Computing the expected value with the same helper as the implementation can reproduce the same bug on both sides.

## Choosing the interface

- Read a saved record back through the interface a caller uses, unless the storage format itself is the contract.
- For scripts, configuration, or agent instructions, exercise controlled inputs and observe their effects.
  Checking the text alone cannot establish runtime behavior.
- For constants, getters, and forwarding calls, look for the first visible consequence, such as a default or a registered route.
- Assert exact wording, call order, or internal structure only when the contract depends on it.

Name cases by the condition and expected behavior so a failure identifies the broken promise.
