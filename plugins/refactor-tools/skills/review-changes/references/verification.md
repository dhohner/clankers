# Safe validation

Inspect proposed commands, scripts, hooks, and dependencies for writes, credential access, network calls, and shared state before execution.
A temporary directory does not isolate credentials, services or writes to outside paths.
Skip destructive operations, deployment, publishing, migrations, shared services, and any command whose effects you cannot bound.
Safe local checks need no separate approval.

Run potential writers, including tests that create caches, only in a disposable copy outside the repository.
Match the reviewed state: use the target revision, index without unstaged edits, or working tree as appropriate.
Include only necessary untracked dependencies.
Prevent writes through shared Git metadata, links, or paths back to the original.

When the environment enforces read-only access to the original, no preservation comparison is needed.
Otherwise compare repository-wide status and index entries including modes before and after validation.
Include content fingerprints and modes for dirty tracked files, non-ignored untracked files, and reviewed files outside Git: status alone misses edits to already dirty files.
Keep this baseline outside the repository.
Comparison never substitutes for isolation.

## When test sensitivity matters

When a safe, inexpensive negative control would settle material doubt about whether a passing test detects the change, use it.
In the disposable copy, compare the passing case with the mechanism disabled.
Only a failure for the intended reason supports sensitivity.
An unexpected pass exposes a coverage gap, not a product defect.
