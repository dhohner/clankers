# Ticket writing

## Content

The title names the outcome, the user story gives the benefit, and the *what to build* note summarizes scope and important limits.
Acceptance scenarios hold the detail.

Describe observable behavior, data outcomes, and constraints, and leave implementation choices to engineering.
Name an internal term only when users see it or the source makes it binding.

Each ticket is standalone: a developer understands it without the planning source or any mention of it.
Planning vocabulary such as `slice`, `tracer bullet`, `AFK`, and `HITL` stays in the breakdown conversation.

## Inherited behavior

Name a predecessor by its ticket title and summarize the contract the ticket inherits from it in *technical notes*.
State the security, ownership, and quota limits that apply.
Write scenarios only for behavior this ticket adds or could break, such as current permissions during a retry.

## Success measures

A usability goal or other success measure goes in *technical notes*, labelled as a measure, with the participants, method, target, and timing that the source states.
A condition that the source makes binding for acceptance or release stays binding, together with its validation method.

## Scenarios

Write one named scenario per product rule or state transition.
Cases of the same rule share its scenario, even when their results differ: one upload limit scenario accepts a 10 MB file and refuses a larger one, and one download authorization scenario grants access to the creator and refuses another user.
State each case's condition and result, and split a scenario only when grouping makes a result ambiguous.

Cover the happy path and every boundary assigned to the ticket.
Keep exact boundary values, time origins, interface messages, permission paths, and failure results.
Write cases as Gherkin steps in the template's panels, without tables or scenario outlines.

Write steps in the first person when a person acts.
For system behavior, name the observer or boundary that verifies it.

## Notes

*What to build* is always present.
Include any other entry only when it carries information, and omit it otherwise instead of writing `None` or `Keine`:

- *Blocked by*: a genuine predecessor.
- *Technical notes*: source constraints, success measures, or context that changes an engineering decision and that no scenario already proves.
- *Assumptions*, *dependencies*, *risks*, *open questions*: as recorded in the ledger.

## Prose

Write plain, neutral sentences that each add behavior, a boundary, a reason, or needed context.
Rewrite source rhetoric from its meaning, and drop it when no meaning remains:

- Source: `This is not just an export; it is a pivotal step toward greater transparency.`
- Ticket: `I export the filtered orders as CSV.`

Keep every fact, quantity, order, denial, exclusion, and uncertainty from the source.
Quote interface text verbatim, including its punctuation.
Elsewhere, join clauses with periods, commas, colons, or parentheses instead of dashes.
Use sentence case, with German noun capitalization and exact product names.
The file contains only the ticket.
