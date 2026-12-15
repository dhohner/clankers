# Refactor tools plugin

Refactor Tools simplifies existing code while preserving behavior and reviews code changes.

## How it works

![Refactor Tools skills process uncommitted changes, commits, or paths: simplify makes safe unstaged edits, and review-changes scores changes in six dimensions without editing files.](./assets/skills.svg)

Each skill runs only when you invoke it directly.

### simplify

`simplify` applies safe simplifications to changed code.

- It targets named files, directories, commits, or ranges, and otherwise staged changes, unstaged changes, the current branch's commits, or the last commit, in that order.
- It limits edits to the function, test, or block around each changed hunk unless you request a pass over the whole file.
- It looks for reusable helpers, unclear code, wasted work, and root causes of special cases.
- It makes changes when the benefit is clear and evidence indicates they preserve behavior and public APIs.
- It preserves existing work, leaves edits unstaged, and provides a command to undo only its edits.
- It runs relevant local tests and project checks.
  - It uses focused comparisons when tests miss important cases.
- It reports what changed and why, skipped suggestions, validation results, coverage gaps, and remaining risks.

### review-changes

`review-changes` reviews changed code without editing it.

- It scores quality, security, simplicity, robustness, scalability, and maintainability from 1 to 10, each with confidence and coverage limits.
- It classifies each finding as a blocker, follow-up, or nit, with location, evidence, and fix.
- It checks the change against applicable `AGENTS.md`, `CLAUDE.md`, and similar guides, and against requirements you supply.
- It runs checks that may write files inside a temporary snapshot.
- It skips commands whose side effects it cannot limit.
- It reports executed checks, skipped checks with reasons, the negative control outcome, and remaining risk.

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
