# Scored report

## Result

Identify the scope (source, revisions or files), summarize the change and state merge readiness.
Name the files reviewed, grouping related changes where useful, and explain any exclusions or limits.
Include outcomes against supplied requirements and non-goals.
Say when there are no findings.
Withhold a verdict if a gap could conceal a blocker.

Use a `Dimension | Score | Why | Confidence | Coverage limits` table with all six rows:

| Dimension | Assess |
| --- | --- |
| Quality | Correct behavior, boundaries, error handling and test coverage |
| Security | Access, untrusted inputs, secrets and sensitive outputs |
| Simplicity | Unnecessary complexity, duplication and dead code |
| Robustness | Partial failures, retries, concurrency and cleanup |
| Scalability | Growth in work, I/O, storage and contention under load |
| Maintainability | Clarity, coupling, documentation, interfaces and stored formats |

Score each dimension from 1 to 10 on findings within stated coverage, independently of confidence.
In `Why`, name every cause below 10 and justify each `n/a` (only when the change cannot affect the dimension).

| Score | Meaning |
| --- | --- |
| 10 | No finding |
| 8–9 | Nits only |
| 6–7 | One weakness to fix soon |
| 4–5 | Fix before merge |
| 2–3 | Several defects or one unsafe to ship |
| 1 | Fails this dimension |

Within a band use the higher score for isolated impact, lower for widespread impact.
Confidence is high for direct checks or complete relevant traces, medium for partial coverage, low for substantial gaps.

## Findings

Report each defect once under its most affected dimension, ordered by severity then cost:

- **Blocker** (score at most 5): demonstrated or well-supported failure requiring a fix before merge, including exploitable flaws or data loss.
- **Follow-up** (at most 7): concrete weakness that need not block release.
- **Nit**: local clarity or convention issue without behavioral impact.

Use this format for each detailed finding, even when there is only one:

```md
## Findings

### 1. <short title> [dimension, severity]

- Where: `path/to/file:line`
- Cost: <concrete failure and trigger, or violated mandatory rule with no established impact>
- Evidence: <Executed | Static trace | Hypothesis> - <support and limits>.
- Fix: <concrete change>
```

Give the leading finding and every blocker in full.
Additional minor findings may go under **Also noted** with their severity, location, evidence and fix.

Distinguish **Executed** (redacted result and tested behavior), **Static trace** (path from trigger to failure), and **Hypothesis** (uncertainty, settling check and why unavailable).
Do not present hypotheses as defects.
When existing tests miss a defect, explain why in `Evidence` by contrasting what they exercise and assert with the failing case or unchecked outcome.

## Validation observed

Summarize what was checked, even if only by inspection.
For executed checks give command, snapshot source, relevant dependencies or mismatches, result and actual coverage.
Distinguish compilation and regression checks from evidence exercising new behavior.
Include any negative control or preservation comparison results.

Use **Remaining risk** for material omissions, unresolved guide conflicts and uncertainty affecting the verdict.
For skipped material checks, explain what prevented execution or why other evidence sufficed.
Identify what remains unverified, including whether the tests would catch the regression if that is unclear.
Omit empty sections.
