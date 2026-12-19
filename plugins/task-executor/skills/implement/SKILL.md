---
name: implement
description: >-
  Implements one `to-agent-tasks` task with red-green TDD and verifies the result against its requirements.
  Use when executing a named task file.
---

# Implement an agent task

Treat the task file as the contract for its outcome, boundary, and validation.
Continue through implementation, verification, reporting, and task state recording.
Implement agreed requirements without further approval, and settle routine choices from repository evidence.

A material decision is an unresolved choice affecting required behavior, a public or persisted contract, security, external state, or scope.
Ask the user directly about ambiguous task selection, missing required sections, the restart of a running task, or unresolved material decisions.
Ask about accepting uncovered items only after reporting.

## Select the task

Select the named task, or the sole task in `action-items/agent-tasks/`.
If neither identifies one task, present the candidates and ask the user to select one.

Require `Outcome`, `Required behavior`, `Acceptance`, and `Validation` sections.
When a section is missing, name it and end with a question: will the user add the section or select another task?
A task that fails these section checks stays unchanged.

Identify the initial `HEAD` and all existing changes in the working tree.
Preserve the user's work and distinguish it from your edits.
After the section checks pass, start the task as `Record the task state` describes.

Limit findings to task changes, including omissions.
Exclude this skill's `state` and `failure` updates from review and the `May change` check.

Modify only `May change` content and preserve every `Must preserve` property.
Exclude only the behavior each `Blockers` item names, and record it as blocked behavior.
Make decisions delegated by `Executor choices` within these limits.

## Implement through TDD

Before implementing any unblocked requirement, load the installed `tdd` skill through the host's skill tool or catalog entrypoint.
Use `task-executor:tdd` for namespaced plugins; otherwise use its catalog name.
If it is missing or disabled, stop and report the required setup.

Apply the TDD loop to every runnable check for unblocked `Required behavior` and `Acceptance` items.
Map every check and its evidence to its task item.
When a check has no runnable harness, record the reason and use the item's `Validation` manual check if available.

Before running validation commands, determine their side effects and target environment.
Require explicit authorization before deploying or mutating shared or remote state.
Use existing authorization when the requested task explicitly supplies it.

A listed validation command alone does not authorize changes to shared or remote state.
Ask for missing authorization before running those commands.
If authorization is denied or unavailable, record the command and affected task items as blocked.

During TDD, run all safe, authorized `Validation` commands and fix failures within scope.
Apply the same safety and authorization rules to all verification, including delegated checks.
Assess and report results even when checks are unavailable.

## Assess coverage

Check the finished implementation against the task, including `Must preserve`.
For each `Required behavior` and `Acceptance` item, require implementation and observed test or manual evidence before counting it as covered.

Reuse reliable TDD and validation results that still apply.
Rerun passing checks only for a reason, such as changed inputs, stale results, or conflicting evidence.
Match additional checks to the risk of plausible defects.

### Independent verification

You may assess coverage inline.
Use independent verification when requested or warranted by risk, complexity, uncertainty, or conflicting evidence.
Divide the work as needed.

Give reviewers the relevant task context, changes, evidence, and authorization boundaries.
Ask reviewers to:

- Preserve the working tree and make no edits.
- Challenge assumptions and prior dismissals.
- Report findings with locations and evidence.

Count unavailable requested reviews and missing reviewer results as uncovered, even if local checks pass.

### Verification limit

Use the user's pass limit or default to three passes.
Count the initial assessment as the first pass.

Within the limit, fix valid gaps in scope through TDD and recheck affected requirements and relevant regressions.
Use a fresh reviewer for repairs only when requested or warranted.

Dismiss findings only with supporting evidence and a rationale.
Ask the user about unresolved material decisions.
At the limit, report remaining gaps without further repairs or passes.

## Report the result

Link each `Required behavior` and `Acceptance` item to its implementation and observed results, or explain what remains uncovered.
Separate blocked behavior, unresolved gaps, and unavailable validation.
List each missing probe result and explain why it is missing.

State your assumptions.
Report material decisions and their rationale.
Report significant findings and how you addressed them.
Classify validation as new-behavior coverage, regression coverage, or manual verification.

## Record the task state

Frontmatter starts with `---` on line 1, holds YAML keys, and ends with another `---` line.
The keys appear in this order: `depends_on`, `state`, and `failure` only for a failed task.
`state` holds exactly one of `pending`, `running`, `failed`, or `done`.

- `pending` means the task has not started.
- `running` means `implement` started the task.
- `failed` means the user declined the remaining verification gaps.
- `done` means the task is complete.

Leave the task file unchanged if it lacks frontmatter or its `state` is missing or unknown.
Never add frontmatter.
When you write the file, change only the `state` line and the `failure` key with its items, and preserve every other byte.
Write the `failure` key only with `state: failed`, and remove it with its items on every other write.

### Start the task

After the section checks pass, and before any other write:

- From `pending` or `failed`, replace the line with `state: running`.
- From `done`, refuse the task and stop without a change.
- From `running`, ask the user to confirm the restart.
  Say that the file cannot show whether another session runs the task, so the user checks that first.
  After a decline, stop and leave the file unchanged.
  After a confirmation, keep `state: running`.

Nothing else prevents two sessions from running one task; the restart question is the only guard.

### Finish the task

Keep `state: running` when a material decision, an interruption, or a tool error stops execution.

Never count missing evidence as success.
Full coverage requires:

- Evidence of coverage for every item.
- No gaps or blockers.
- A result for every state probed.
- Success on all required validation and requested reviews.

With full coverage, replace `state: running` with `state: done`.

If coverage is incomplete, report the result before asking whether the user accepts the uncovered items.

Remaining gaps are unresolved defects or coverage gaps found in the final inline or independent assessment.
Keep blocked behavior and missing results separate from these gaps.

- After acceptance, replace `state: running` with `state: done`.
- After a decline with remaining gaps, replace `state: running` with `state: failed`, followed by a `failure` list.
- After a decline without remaining gaps, replace `state: running` with `state: pending`.

The `failure` list is a YAML block list with one item for each remaining gap and none for blocked behavior.
Write each item on one line, indented with two spaces, as one double-quoted summary of the gap.
Inside the string, escape each `"` and each `\` with a backslash.

```yaml
state: failed
failure:
  - "Acceptance 2: no test covers an empty tag list"
```
