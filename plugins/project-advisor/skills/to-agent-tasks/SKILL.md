---
name: to-agent-tasks
description: >-
  Turn an accepted `to-spec` `spec.yaml` into standalone Markdown tasks for an autonomous coding agent.
  For tracker tickets, use `to-issues`.
---

# Create agent tasks

Convert one accepted `spec.yaml` into standalone Markdown tasks in dependency order: each task executes without the spec or sibling files.
Read `spec.yaml` as the source of truth, and treat `index.html` as its rendered copy for human review.
Write to `action-items/agent-tasks/` unless the user selects another destination.
Write directly unless a gate below applies.

## Accept the source

Require top-level `status: Accepted` in the supplied `spec.yaml`, even when the user accepts in chat.
If missing or different, stop before presenting a breakdown and write nothing.
Ask for explicit acceptance through `to-spec` if needed and request the republished manifest.
Never change the status yourself.

Take behavior from `blocks.requirements` and validation context from `blocks.testing_strategy`.
Write the [source map](references/source-map.md) with one disposition per source item.
Include scenarios, constraints, non-goals, decisions, design tree nodes, risks, questions, success measures, dependencies, and validation links.

## Shape the tasks

Create the smallest set of outcome slices that covers the source.
Express each dependency as a required predecessor capability.
When a split, merge, or order is unclear, apply [references/slice-design-checklist.md](references/slice-design-checklist.md).
If the user requests breakdown review, present it and wait before writing.

Ground each slice in verified entry points, contracts, conventions, and safe local validation from the repository.
Revise the slices when evidence reveals a coupling or sequence boundary.
Check that each tool a validation command needs is installed, such as with `command -v <tool>` or its version flag.

Resolve decisions from the spec first, then from repository evidence.
When a slice touches durable data, state, thresholds, time, retries, concurrency, coupled writes, external effects, authorization, or tenant isolation, it has contract risks: resolve them with [references/contract-precision.md](references/contract-precision.md).
Delegate routine, reversible implementation choices to the executor.

A decision is material when it would change required behavior, a public or persisted contract, security, external state, or scope.
A material decision that neither the spec nor the repository settles is a gap in the accepted spec.
Only the acceptance gate settles a gap, so a task never settles one, not even as an assumption.
Collect the gaps during shaping, and ask the user once, before writing, how to handle each one:

- Revise the spec with `to-spec`, so the decision passes the acceptance gate, and continue from the revised `spec.yaml`.
- Keep the decision open as a scoped blocker.

When nobody can answer in this session, keep each gap as a scoped blocker, and report it as a candidate for a spec revision.
Name the exact behavior each blocker prevents and leave the rest of the slice deliverable.

## Write the tasks

Follow [references/agent-task-template.md](references/agent-task-template.md) for every task file.
Name files in dependency order, such as `01-short-task-title.md`.
Keep existing task files and choose unused names, unless the user asks for a regeneration, which replaces them.

State all prerequisite contracts inline, including indirect ones.
List only direct predecessors in `depends_on` and `Needs first`.
Keep each blocker in the affected task, with the evidence needed to unblock it.

## Audit the tasks

`<skill-dir>` is the directory that holds this `SKILL.md`.
In an installed plugin, it is in the plugin cache and not in the user repository.
Run the validator from the repository root with Python 3.9 or newer:

```sh
python3 <skill-dir>/scripts/validate_tasks.py <destination> --spec <spec.yaml>
```

When the destination keeps task files from an earlier run, of this spec or another, add `--files` with the task file names of this run.
When this run writes no task file, add `--files` without names, so the validator checks the source map and leaves kept tasks as they are.

Rely on the validator for file structure, executor text, dependency references, shared block copies, coverage labels, and source map structure.
Use the [semantic criteria](references/task-writing-checklist.md) for what it cannot judge: source completeness, standalone execution, evidence, boundaries, and consistency.
Batch related corrections and rerun the validator on the corrected set.
Only report completion when the final files pass both checks.
If validation remains blocked, identify the affected files, diagnostics, and needed resolution.

Report the files in execution order, the source map path, the validator result, material assumptions, missing tools, and unresolved blockers.
