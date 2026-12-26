# Semantic review of agent tasks

## Coverage and consistency

The map shows where to look; task text establishes coverage.
Across the named tasks, account for every clause and scenario, including split requirements, exclusions, validation links, and scoped blockers.
Preserve identifiers, values, units, and source claims without inventing priority or magnitude.
Check that tasks agree on vocabulary, field names, response shapes, ordering, and failure behavior even outside shared blocks.

## Standalone execution

A coding agent with the repository and one task can deliver its outcome without reading the spec or sibling tasks.
Each prerequisite is necessary, available from an earlier task, and described in enough detail to use.
A dependency on a blocked capability cannot be treated as satisfied.

Repository notes identify verified entry points, binding contracts, or wiring that affects a decision or takes more than a simple search to discover.
Distinguish existing behavior from proposed changes.
Omit generic advice and repeat a binding fact in acceptance only as observable evidence.

## Implementation boundaries

Name specific invariants at risk, including callers, stored data, and access rules.
Never promise to preserve a contract the task changes.
Leave routine choices such as layout, algorithms, and injection style open unless evidence binds them.
Label suggestions as nonbinding.
A material gap blocks only the affected behavior; the task still delivers the rest.

## Acceptance and validation

Checks start from inspected fixture state or establish their own preconditions.
Give the action and observable result, including applicable boundaries, denial, recovery, replay, and concurrency.
Local commands or manual alternatives must actually demonstrate the claimed coverage.
