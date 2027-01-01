# Refactor tools plugin

Refactor Tools simplifies existing code while preserving behavior and reviews code changes.

## How it works

![Refactor Tools skills process uncommitted changes, commits, or paths: simplify makes safe unstaged edits, and review-changes scores changes in six dimensions without editing files.](./assets/skills.svg)

Each skill runs only when you invoke it directly.

### simplify

`simplify` applies safe simplifications to changed code.

- It targets named files, directories, commits, or ranges, and otherwise staged changes, unstaged changes, the current branch's commits, or the last commit, in that order.
- It limits edits to the function, test, or block around each changed hunk unless you request a pass over the whole file.
- It looks for reusable helpers, unclear code, definitions that must stay in sync, wasted work, and root causes of special cases.
- It preserves behavior and public contracts.
  It can change internal exports when it can identify all consumers and safely update them within scope.
- It preserves existing work, leaves edits unstaged, and provides a command to undo only its edits.
- It runs relevant local tests and project checks.
  - It uses focused comparisons when tests miss important cases.
- It reports what changed and why, skipped suggestions, validation results, coverage gaps, and remaining risks.

### review-changes

`review-changes` reviews changed code without editing it.

- It reviews staged and unstaged tracked changes by default, or the scope you specify.
  Include untracked files by naming or requesting them.
- It checks applicable repository guidance and any requirements and non-goals you supply.
- It scales the investigation to the risk and complexity of the change.
  A typo may need only inspection, while a public API change may require checking how callers use it.
- It runs relevant automated checks when a change could affect runtime behavior and execution is safe and proportionate.
  It isolates potential writes in a disposable snapshot, skips commands with unsafe or uncertain effects, and explains material omissions.
- It scores quality, security, simplicity, robustness, scalability, and maintainability from 1 to 10 with confidence and coverage limits, explaining any `n/a` ratings.
- It ranks blockers, follow-ups, and nits by impact and gives locations, evidence, consequences, and fixes.
- It explains what the evidence establishes and what remains uncertain.
  A negative control is useful when it can settle a material doubt about test coverage.

## Usage

```text
/refactor-tools:simplify
/refactor-tools:simplify src/components/ focus on duplication
/refactor-tools:review-changes
/refactor-tools:review-changes the change implements the attached task description
```

## Learn more

- `simplify` - see [the skill definition](./skills/simplify/SKILL.md)
- `review-changes` - see [the skill definition](./skills/review-changes/SKILL.md)

## Authors

[dhohner](https://github.com/dhohner)
