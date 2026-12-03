# PRD to issues

Break a Product Requirements Document into work items for Jira that developers can implement independently.
Each item covers a thin vertical slice, following the tracer bullet approach.

The items describe desired behavior and verifiable outcomes for experienced developers.
Tickets with dependencies summarize the contracts they inherit and test behavior they add or could invalidate.
Scenarios group cases by product rule or state transition and specify each case's conditions and expected result.

Different values, permission paths, and interface languages can share a scenario.
The skill sets no fixed scenario count.
Usability goals and other success measures provide validation context unless the source explicitly makes them acceptance or release conditions.

## How it works

The skill accepts a PRD, an accepted `to-spec` bundle, a feature brief, or settled planning prose.
Use `brief` mode for planning prose or feature briefs that are not packaged as `to-spec` artifacts.

1. Reads the PRD from a workspace file or asks the user for it.
   When both exist, it prefers current `to-spec` `spec.yaml` manifests over the rendered `index.html`.
2. Checks repository terminology, workflow names, role names, interface labels, and constraints that need explanation when the source is ambiguous or explicitly refers to repository context.
3. Uses `blocks.requirements`, `blocks.testing_strategy`, and traceability links as the main PRD source.
   It splits the PRD or feature brief into thin vertical slices, each covering a complete flow that can be demonstrated on its own.
4. Asks you to approve the breakdown in `default` mode, and asks only for necessary clarification in `brief` mode.
5. Writes one Markdown file per slice into `action-items/jira-issues/`.

## Modes

You can supply the two arguments independently and in any order.

| Argument | Values | Default | Effect |
| --- | --- | --- | --- |
| Mode | `default`, `brief` | `default` for a PRD or `to-spec` bundle, otherwise `brief` | `default` asks you to approve the breakdown before writing; `brief` writes directly and asks only about decisions that change the slices |
| Ticket language | `de`, `en` | `de` | Sets the language of the tickets, including the panel headers, Gherkin keywords, and note labels |

The PRD, brief, and repository language never select the ticket language.
An English PRD becomes German tickets by default, and a German brief becomes English tickets when `en` is selected.

## Output format

Each generated file uses HTML panels compatible with Jira:

- User story header: colored `Als / möchte ich / damit` or `As / I want / so that` format
- Acceptance criteria (`jePanel_info`): header followed by named scenarios that group related cases by product rule
- Scenario panels (`jePanel_dashed`): Gherkin syntax with colored keywords: `Angenommen`, `Wenn`, `Dann`, `Und` in German and `Given`, `When`, `Then`, `And` in English
- Notes panel (`jePanel_idea`): concise implementation context, assumptions, dependencies, risks, and open questions without turning the item into an execution script

## Usage

```text
"Convert the PRD into Jira issues"
"Break this PRD down into work items"
"Create implementation tickets from the PRD"
"Split the accepted spec.yaml from the to-spec bundle into Jira-ready slices"
"Break this PRD into Jira issues in English"
```

## Terminology

Write tickets in the selected ticket language, using natural phrasing for a product team that speaks it.
Treat terms as names and keep each one in the language the team uses in conversation.

In German tickets, `Redirect URL` and `Feature Flag` stay English while `Bestellung` and `Freigabe` stay German.
A coined compound such as `Weiterleitungs-URL` would make a developer search for a field name absent from labels, documentation, and config keys.

In English tickets, keep names in whichever language the team uses.
Keep the spelling of names already on screen; a synonym such as `View Presets` would obscure the name.
A term the team keeps in German, such as `Freigabe`, stays German inside the English sentence.

`references/language-de.md` and `references/language-en.md` define the full rule for their language.

## Files

- `SKILL.md` holds the workflow: source ledger, slicing, approval, writing, and checks.
- `references/to-spec-bundle.md` explains how to read a `to-spec` bundle.
- `references/ticket-writing.md` defines ticket content, scenarios, notes, and prose for both languages.
- `references/jira-issue-template.md` holds the structural rules that both Jira templates share.
- `references/jira-template-*.md`, `references/language-*.md`, and `references/example-ticket-*.md` hold the template, wording rules, and a worked example for each language.
- `evals/` contains realistic prompts and expectations for regression checks in both languages.

## Author

Daniel Hohner
