---
name: incremental-commits
description: Plan a reviewable series of commits from uncommitted Git changes and stage one commit at a time for the user to commit. Use for plan-only requests, splitting a working tree into logical commits, or staging the next part of a series. Leave requests for just a commit message to commit-message.
---

# Stage incremental commits

Break the work into meaningful, reviewable commits that build on each other.
Stage only the next commit for the user to review and commit.
For a plan-only request, propose the sequence without touching the index.
Never change working tree files, commit, or rewrite history.

## What belongs together

Base the plan on staged, unstaged, and untracked changes in scope.
Exclude secrets, local configuration, and unrelated work.
Report unresolved conflicts or an empty scope and stop.
Clarify ambiguous scope before staging.

Account for every change in scope exactly once.
Each commit should deliver one useful outcome and work with only the commits before it.
Keep behavior with its tests, documentation, and supporting edits.

Split work when a reviewer could reasonably accept one change and ask for revisions to another, even within a file.
Combine steps when reviewing them separately adds little value.
A single cohesive change can stand alone.

When continuing, adapt the remaining sequence to user feedback, Git history, and current changes.
Explain material changes to the plan.
If the previous step is still staged, stop there.
An empty index alone doesn't mean the user committed it.

## Protect staged work

A normal commit includes the entire index, even when the user names specific paths.
Compare all staged changes with the next outcome before staging anything.

- If they match exactly, leave the index alone.
- If the index contains any other changes or only part of the outcome, explain what's extra or missing and ask before changing it.
- If the index is empty, stage only the intended changes.
  For mixed files, select hunks or apply a patch to the index.
  If you can't isolate the outcome, stop and report what's staged so far.

## Ready for review

Mark a step ready only when the full staged patch contains exactly that outcome, later work remains unstaged, and `git diff --cached --check` passes.
Stop verification there unless the user or repository requires more.
Report failed checks or anything you couldn't verify about the staged patch.

Show the ordered commit subjects and mark what's staged.
For partially staged files, explain which changes are staged and which remain.
