# Slice design

A slice delivers one observable user or system outcome in one coding agent run.
It includes the smallest end-to-end change that makes the outcome real, with focused evidence in behavior, tests, or repository artifacts.

## Shaping rules

Start from observable scenarios and outcomes.
Fold database, API, UI, migration, refactor, documentation, and test work into the outcome it enables.
Make an engineering capability its own slice only when it is independently verifiable and a later outcome requires it first.

Split a candidate that contains independently releasable outcomes, materially different risk or validation, or an unavoidable sequencing boundary.
Combine requirements when one end-to-end demonstration proves them together without hiding a second outcome.
Keep testing strategy items with the slice whose completion they prove.

State why each predecessor capability is required.
Remove ordering edges based only on task numbering, preferred implementation sequence, or shared files.

Mark a slice blocked only when safe implementation needs a human decision, external access, an unavailable artifact, an unresolved contract, or a predecessor capability.
Name the exact missing input and the decision or evidence that unblocks it.
