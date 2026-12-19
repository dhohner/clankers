# Test quality

Ask what incorrect result would make the test fail.
Assert enough of the contract to distinguish that result from success.
For example, a payment that fails should leave the balance unchanged as well as return the promised error.

Use expectations from a specification, a worked example, or a known good result.
Computing the expected value with the same helper as the implementation can reproduce the same bug on both sides.

## Choosing the interface

- Read a saved record back through the interface a caller uses, unless the storage format itself is the contract.
- For scripts, configuration, or agent instructions, exercise controlled inputs and observe their effects.
  Checking the text alone cannot establish runtime behavior.
- For constants, getters, and forwarding calls, look for the first visible consequence, such as a default or a registered route.
- Assert exact wording, call order, or internal structure only when the contract depends on it.

Name cases by the condition and expected behavior so a failure identifies the broken promise.
If a refactor breaks the test without changing that promise, look for an assertion tied to the implementation.
