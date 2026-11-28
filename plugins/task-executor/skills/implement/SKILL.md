---
name: implement
description: >-
  Implements one `to-agent-tasks` task through red-green TDD and independent requirement verification.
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
Record the `HEAD` commit and every existing working tree change.
After the section checks pass, start the task as `Record the task state` describes.
Track files changed for the task and limit verifier verdicts to them.
Exclude the task file's `state` line and `failure` key from the tracked changed files and from the `May change` check, because this skill writes them.

Modify only `May change` content and preserve every `Must preserve` property.
Exclude only the behavior each `Blockers` item names, and record it as blocked behavior.
Create a decision ledger with one entry per `Executor choices` item.

## Implement through TDD

Before implementing any unblocked requirement, load the installed `tdd` skill through the host's skill tool or catalog entrypoint.
Use `task-executor:tdd` for namespaced plugins; otherwise use its catalog name.
If it is missing or disabled, stop and report the required setup.

Apply the TDD loop to every runnable check for unblocked `Required behavior` and `Acceptance` items.
Map every check and its evidence to its task item.
When a check has no runnable harness, record the reason and use the item's `Validation` manual check if available.
Record each material choice and its rationale in the ledger.

Before running validation commands, determine their side effects and target environment.
Require explicit authorization before deploying or mutating shared or remote state.
Use existing authorization when the requested task explicitly supplies it.

A listed validation command alone does not authorize changes to shared or remote state.
Ask for missing authorization before running those commands.
If authorization is denied or unavailable, record the command and affected task items as blocked.

Run all safe, authorized task `Validation` commands and fix failures within scope through TDD.
Apply these rules to verifier commands too.

Continue to verification and reporting with unavailable checks recorded as uncovered, including their reasons.
Do not count an unavailable check as passed.

## Verify coverage

Run up to the user's verification limit of verifier passes, or three by default.
For each pass, send a fresh verifier subagent the canonical verifier prompt below.
Fill its placeholders from the current task result.

Give every reported gap one disposition before the next pass:

- Fix valid gaps within scope through the TDD loop.
- Settle gaps in the ledger when `Executor choices` delegates them or repository evidence supports a routine, reversible choice.
- Reject a gap only with boundary evidence and rationale.
- Pause and ask the user when a gap exposes an unresolved material decision.

Send the fixes, ledger, blocked behavior, and rejected gaps to the next fresh verifier.
Continue until a verifier reports no gaps and results for every probed state, or the pass limit is reached.
At the limit, record every remaining gap's disposition and every missing probe result before reporting.

## Report the result

Map every `Required behavior` and `Acceptance` item to its implementation and observed validation evidence, or its blocker.
Report rejected gaps with their rationale, and list unresolved gaps separately.
List blocked behavior, probed states without a result, assumptions, and the decision ledger.
Classify validation as new-behavior coverage, regression coverage, or manual verification.
Name every untested item.

## Record the task state

Frontmatter starts with `---` on line 1, holds YAML keys, and ends with another `---` line.
The keys appear in this order: `depends_on`, `state`, and `failure` only for a failed task.
`state` holds exactly one of `pending`, `running`, `failed`, or `done`.
`pending` means not started, `running` means implement started the task, `failed` means verifier gaps remained and the user declined them, and `done` means complete.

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

Full coverage requires the final verifier to report no gaps.
It must classify every `Required behavior` and `Acceptance` item as covered.
It must also report a result for every state it probed.
With full coverage, replace `state: running` with `state: done`.

Otherwise, after reporting, ask whether the user accepts uncovered items.
These include remaining gaps, blocked behavior, items without observed evidence, and probed states without a result.
Remaining gaps are the gaps the final verifier reported.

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

## Canonical verifier prompt

For verifier preparation, read only this section.
Send each fresh verifier the block below unchanged except for filled placeholders.

```text
Verify <task file path> against changes in <changed files>.
Read the task, changed code, tests, and recorded decisions.
Decision ledger:
<ledger, or "None">
Blocked behavior:
<behavior and its blocker, or "None">
Validation boundaries:
<commands, targets, side effects, and authorization status>
Prior rejected gaps:
<gap, boundary evidence, and rationale, or "None">
Treat ledger entries as binding when Executor choices delegates them or repository evidence supports them as routine and reversible.
Flag choices affecting required behavior, a public or persisted contract, security, external state, or scope unless the task or a binding ledger entry resolves them.
Reassess every rejected gap independently.
Classify every Required behavior and Acceptance item as covered, blocked, or a gap.
Covered requires implementation plus observed test or Validation evidence.
Run the task's Validation commands only within the supplied target and authorization boundaries.
Use only safe, authorized commands for every probe.
Report unavailable commands and affected task items as blocked, with their reasons.
List states the change creates, such as new inputs, error paths, partial failures, and interactions with existing behavior.
Probe each state adversarially: assume it hides a security, data integrity, or Must preserve defect until evidence rules one out.
Exercise a state with safe commands where a harness exists; otherwise, inspect the code.
Preserve the working tree and make no edits.
Report each classification with evidence.
Report each probed state's method and result.
Report each gap with its location and the missing behavior or observed defect.
```
