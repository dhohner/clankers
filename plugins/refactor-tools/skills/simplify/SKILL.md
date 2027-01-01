---
name: simplify
description: Simplify changed code in place while preserving behavior and edit scope.
disable-model-invocation: true
---

# Simplify Changed Code

Apply worthwhile simplifications directly.
Prioritize the focus the user specifies after the invocation.
Base review depth and delegation on complexity, risk, and shared context.

Use another workflow for features, bug hunts, redesigns, or reviews that only report findings.

## Scope

Use the first applicable source:

1. Files, directories, commits, or revision ranges the user names.
2. Staged changes (`git diff --cached`).
3. Unstaged changes to tracked files (`git diff`).
4. All branch commits since the merge base with the default branch.
   - Use `origin/HEAD` or, if unavailable, local `main` or `master`.
   - Skip this source on the default branch or if no default branch exists.
5. The last commit (`git show HEAD`).

Snapshots cover only tracked files.
Ask the user to stage any named untracked files first.
If Git cannot determine the scope, stop and ask for files.

Exclude binaries, generated artifacts, lockfiles, source maps, and vendored code.
If nothing qualifies, reply exactly `No eligible files found in the selected scope.`

Limit edits to the **edit region**: the smallest coherent unit containing each selected hunk.
Examples include a function, class member, test case, or local block.
Tie findings to these regions even when the underlying fix lies elsewhere.
Respect narrower limits the user sets.

- Widen edit regions only as needed for helpers, imports, types, or adjacent duplicate branches.
- Edit whole files only on explicit request.
- If boundaries are unclear, ask for a current diff, revision range, or explicit request to edit whole files.
- Ask to narrow or split the work only if you cannot safely cover the scope.

Follow applicable repository instructions from the root through each target directory.
These include `AGENTS.md`, `CLAUDE.md`, `CLAUDE.local.md`, `.github/copilot-instructions.md`, and `.cursorrules`.
Follow the repository's precedence rules or default to the nearest rule.

## Choose changes

Look for concrete costs in the code:

- **Reuse:** Check nearby code and shared modules for helpers that already implement the logic.
  Compare edge cases before reusing a helper.
- **Quality:** Prefer direct control flow, clear names, and shared structure.
  Look for nesting, dead code, duplicate branches, and repeated test setup.
  Treat general style advice as context and flag specific rule violations.
- **Efficiency:** Look for repeated computation or I/O, unnecessary serialization, and excess retained state.
  Check for blocking work at import, at startup, or on hot paths.
  Suggest a concrete alternative even when changing the timing would be unsafe.
- **Root cause:** Trace special cases into shared code.
  Explain any underlying fix that would remove the workaround, even outside the edit region.

After local cleanup, assess the selected changes together: where would adding one case require coordinated edits?
Look for parallel maps, arrays, or configuration across files as well as within them.
Prefer one definition per case when the values must stay in sync.
Keep independently maintained data separate even if its keys match.

Make the smallest safe edit for each worthwhile improvement.
Preserve observable behavior and public contracts unless the user explicitly requests otherwise.
Check contracts, callers, and tests for accepted inputs, results, side effects, timing, ordering, and errors.
Change or remove internal exports, signatures, or types only when you can identify all consumers and safely update them within scope.
Treat uncertain external use as a public contract.
Preserve test intent, coverage, and assertion strength.
Leave uncertain changes and unresolved conflicts for the user.

## Protect and validate the work

Stop if you cannot isolate your edits.
Preserve staged and unstaged work, leave the index untouched, and keep your edits unstaged.

Before editing, snapshot the tracked working tree with `git stash create`.
If the command succeeds without returning a hash, use the current `HEAD` hash.

Find commands in project instructions, task runners, manifests, CI, and documentation, then fall back to language defaults.
Inspect commands for side effects and use only safe local checks that cannot affect remote or shared environments.
Run the narrowest relevant tests, type checks, linters, and custom project checks on the finished changes.

If equivalence depends on a branch or edge case, require observed evidence that exercises it.
A focused comparison with the original can provide that evidence.
Passing tests that miss the affected behavior are insufficient.

Consider a negative control only if unsure whether a check would catch a meaningful regression.
Use an isolated copy, confirm the intended failure, and discard the break.

Use the baseline when needed to identify existing failures.
Revert unsupported edits and fix or reverse regressions, touching only your own changes.

Never include concurrent work in the undo command.
If edits remain, take another snapshot the same way and verify that the diff contains only your edits.

## Report

Lead with the most important outcome and why it matters.
If nothing merits a change, explain why.
For a small cleanup, describe the change once in the opening sentence.

Use plain engineering language, sentence case for headings, and only the sections the work needs.

Follow the summary with a `Source:` line identifying the selected changes.
For branch commits, include the default branch and merge base on that line.
State the focus, list exclusions with reasons, and note any widened edit regions or explicit whole-file scope.

Group applied fixes under `Changes` and skipped suggestions under `Left unchanged`.
Start each finding with a descriptive title and source location.
For each change, explain the cost removed.
Under `Left unchanged`, give the concrete alternative and the specific blocker for each worthwhile simplification you skipped.
When the alternative exceeds the requested scope or changes a public contract, ask the user directly in that finding for permission to make the specific change.

For each project rule violation, include this evidence in the same finding for both applied fixes and skipped suggestions:

- Name the rules file and quote the rule verbatim.
- Give the original `path:line` and quote the full offending line.

Briefly summarize observed results, behavior covered, gaps, and material risks.

If edits remain, note their staging status and close with a short `Undo` section.
Briefly warn that Git may prune unreferenced snapshots.
Supply this command with actual snapshot hashes to undo only your edits from the repository root:

```sh
git diff --binary <before> <after> | git apply -R
```
