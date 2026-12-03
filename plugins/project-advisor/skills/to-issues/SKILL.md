---
name: to-issues
description: >-
  Converts a PRD, feature brief, Gherkin scenarios, or an accepted `to-spec` bundle into local Jira ticket files.
  Use when requirements need to become Jira tickets or backlog items.
argument-hint: "[default|brief] [de|en]"
---

# To Issues

Write Jira tickets for experienced developers.
Each ticket is a tracer bullet: a thin end-to-end outcome that can be demonstrated on its own.
Save them in `action-items/jira-issues/` unless the user chooses another location.
Write the tickets in German unless the user passes `en` or asks for English; the source language has no say.

## 1. Build the ledger

When the source is a `to-spec` bundle, or only its `index.html`, read [to-spec bundles](references/to-spec-bundle.md) first.

List every behavior, constraint, exclusion, dependency, success measure, risk, and open question from the source in a ledger, with requirement IDs where they exist.
Supplied Gherkin is the functional source of truth.
Only the requested source adds requirements.
Repository context may clarify its terms and constraints; examples, evaluation fixtures, and earlier tickets add nothing.

Ask, in one short round, only about missing decisions whose answers would change the slices.
Record every other gap as an assumption or open question, and leave it unsettled.

Done when every source item is in the ledger and no unanswered question could change the slices.

## 2. Slice

- Group requirements that produce one demoable outcome, and split a slice that carries unrelated behavior.
- Fold API, database, UI, migration, test, and architecture work into the outcome that needs it.
- Carry a shared constraint into every slice it governs.
- Name a predecessor only when the slice cannot be built or verified without it.
- Order slices by prerequisite, then by earliest useful outcome.

The mode decides whether the breakdown needs approval.
Without a mode argument, use `default` for a PRD or `to-spec` bundle and `brief` for anything less formal.

- `default`: present the breakdown and wait for approval, unless the user has already approved it or asked for the files directly.
- `brief`: continue to writing, unless the user asked to review the breakdown.

A breakdown lists each slice's title, type, predecessors, and covered requirements.
The type is `HITL` when the slice needs an unresolved product, design, architecture, policy, or compliance decision, and `AFK` otherwise.

Done when every deliverable requirement maps to a slice and any required approval is given.

## 3. Write the tickets

Read these before the first ticket:

- [Ticket writing](references/ticket-writing.md): content, scenarios, notes, and prose.
- [Jira structure](references/jira-issue-template.md): rules shared by both templates.
- German: [language](references/language-de.md) and [template](references/jira-template-de.md).
- English: [language](references/language-en.md) and [template](references/jira-template-en.md).

When ticket shape or phrasing is still unclear, read the worked example in [German](references/example-ticket-de.md) or [English](references/example-ticket-en.md).

Write one file per slice, numbered in delivery order, such as `01-short-slice-title.md`.

## 4. Check the tickets

Compare the saved tickets with the ledger in both directions, then with every rule in the references you read for step 3.
Fix each violation and check again.

Done when every ledger item appears in a ticket or is a deliberate exclusion, every ticket claim traces to the ledger, and no rule is violated.
Report the files in delivery order, material assumptions, and open questions.
