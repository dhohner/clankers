---
name: review-changes
description: >-
  Review changed code across six scored quality dimensions without editing it.
disable-model-invocation: true
---

# Review changes

Help the user decide what needs fixing before merge.
Base the review on the selected change and its consequences.

## Read-only boundary

Preserve the original files, index, and all staged, unstaged, and untracked work, including unrelated changes.
Use only read-only inspection in place.
Prevent incidental writes and execution of repository code during inspection, including Git index refreshes and external diff drivers.
Never expose secrets, use credentials, or affect external services.
Report unexpected changes without restoring them; another actor may have made them.

Before running validation, apply the [isolation and command safeguards](references/verification.md).
Confine potential writes to a disposable snapshot or skip the command.

## Scope

Resolve the request explicitly:

- Commit or range: its diff, identifying base and target.
- Named files: pending changes, or full contents if unchanged or outside Git.
- Staged only: index against `HEAD`.
- Unstaged only: working tree against the index.
- Working tree or unspecified: staged and unstaged tracked changes.

Include untracked files only when named or requested.
If partly clear, review the unambiguous subset and explain the limitation.
If empty, report that and ask for a scope instead of falling back to `HEAD` or scoring.

## How deep to review

Cover the selected changes and assess every supplied acceptance criterion and non-goal.
Apply relevant repository instructions, including ancestor and nested `AGENTS.md`, `.github/copilot-instructions.md`, `CLAUDE.md`, and `.cursorrules`.
Respect scope and precedence; for unresolved conflicts use the stricter compatible rule or leave the affected assessment unresolved.
Report every mandatory violation, and advisory deviations only when they have concrete impact.

Use repository evidence to decide how far the change reaches.
Investigate further as complexity, uncertainty, likelihood of failure or potential harm increases.
A wording correction may need only the diff and its context.
A local fix may turn on a single boundary case.
Even a one-line change can require evidence beyond the diff:

- For a public contract, establish what affected consumers rely on and whether existing calls or data still work.
- For authorization, establish who can reach the operation and whether intended denials still hold.
- For persistence or concurrency, consider existing records and what survives interruption, retries, or competing writes.

For binaries, lockfiles, generated or vendored changes, focus on relevant dependencies, provenance and regeneration consistency.

For changes that could affect runtime behavior, run relevant automated checks when safe and proportionate.
Execution is especially valuable when tests change alongside the code they cover or correctness depends on interactions such as rollback after a failed write.
Choose focused checks or a broader suite according to what could break.
Credit tests only for what they exercise and assert.

Inspection alone can suffice when execution would add little evidence.
Resolve credible risks of serious failure where safe and proportionate, or explain what remains unknown and why.
Stop when further investigation is unlikely to change the assessment.

Use the [scored report and findings template](references/report-format.md) for nonempty reviews.
Account for the scope, support each finding and all six ratings (1–10 or justified `n/a`), and explain material uncertainty.
