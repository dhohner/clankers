# Task executor plugin

Task executor implements task files for coding agents and standalone changes using TDD, and verifies each task result before reporting completion.

## Install

In Claude Code 2.1.275 or later, install it from the marketplace in one step:

```text
/plugin install task-executor --marketplace dhohner/clankers
```

For earlier Claude Code versions and for Codex, see [Install](../../README.md#install).

## How it works

![`implement` checks one task, implements it with TDD, and assesses coverage inline or through independent review.
It uses TDD for repairs before reporting.
`tdd` also runs independently.](./assets/workflow.svg)

### implement

The `implement` skill executes one task file from `project-advisor:to-agent-tasks`.

- Rejects tasks missing required sections and excludes only the behavior each listed blocker names.
- Resolves routine, reversible choices using repository evidence.
- Records and explains material decisions.
- Asks you about unresolved decisions that would change required behavior, a public or persisted contract, security, external state, or scope.
- Uses `tdd` for runnable checks and the task's manual checks where automation is unavailable.
- Checks the finished implementation against every requirement and acceptance item.
  - Reuses observed evidence that still applies.
- Uses independent review when requested or warranted by risk, complexity, uncertainty, or conflicting evidence.
- Rechecks affected items and relevant regressions after repairs, within your verification limit.
  - The default limit is three passes, including the initial assessment.
- Reports evidence, blocked behavior, unresolved gaps, unavailable checks, material decisions, and assumptions.
- Records the task state in the task frontmatter, as described in [Task states](#task-states).

#### Task states

The `state` key of a task file holds one of four states:

- `pending`: not started.
- `running`: implement started the task.
- `failed`: you declined unresolved verification gaps at the pass limit.
- `done`: complete.

implement writes `state: running` after the task passes its section checks, and removes any `failure` list from an earlier failed run.
It refuses a task in `state: done` without a change.
For a task in `state: running`, implement asks you to confirm the restart before any write.
The file cannot show whether another session runs the task, so check that first; after a decline, implement stops and leaves the file unchanged.
A stop for a material decision, an interruption, or a tool error keeps `state: running`.

After full coverage, or your acceptance of uncovered items such as remaining gaps or blocked behavior, implement writes `state: done`.
If you decline and inline or independent verification still finds gaps, `implement` writes `state: failed`.
It lists one double-quoted summary per remaining gap under `failure`:

```yaml
state: failed
failure:
  - "Acceptance 2: no test covers an empty tag list"
```

Blocked behavior never appears in the `failure` list.
If you decline and no gaps remain, the task returns to `pending` for a later bulk run.
A task file without frontmatter, or with a missing or unknown `state`, stays unchanged.
implement changes only the `state` line and the `failure` list, and preserves every other byte.

Task files in the `running` and `failed` states need project-advisor 0.55.0 or later, because older to-agent-tasks validators reject them.

Run `/refactor-tools:review-changes` on the result when the change warrants a review.
`implement` and `tdd` never commit.
Review and commit their results yourself.

### Task progress pane

In Claude Code, task executor shows the agent tasks in `action-items/agent-tasks/` in a pane beside the chat.
Inside a working copy, the folder sits under the copy's root and stays the same after a shell `cd` or a move of the project root into a subdirectory.
Outside a working copy, the folder sits under the session's project root and stays the same after a shell `cd`.

- The pane opens at session start when the folder holds at least one task file.
- `/task-progress` opens it at any time, also when the folder is empty or missing.
- Each `source-map-<slug>.md` gets one group, titled with the spec title from its `# Source map:` heading.
- A group lists the existing task files that the `Tasks` column of its source map names, in file name order; a task that two source maps name appears in both groups.
- Task files that no source map names appear in a last `Other tasks` group.
- Each group sits in a card whose border takes the error color for a failed or invalid task or an unreadable source map, the warning color for a running task, the success color when every task is done, and the inactive color otherwise.
- Below its title, each group shows a bar with one segment per task in row order, also while the group is closed.
- The bar ends in the group's done count, such as `3/5`, and the counts of all groups line up in one right-aligned column.
- A done, running, failed, or invalid task draws a heavy segment, and a ready or waiting task a light, dimmed one.
- When a group has more tasks than the bar has columns, the bar shows only the first tasks, and the card border still shows a failure or a running task among the rest.
- Each row shows the first `# ` heading of the task file, or its file name, after one marker: `✓` done, `●` running, `✗` failed, `○` ready, `·` waiting, or `!` invalid.
- A pending task is `ready` when every task in its `depends_on` exists and is done, and `waiting` otherwise.
- Done and waiting rows are dimmed and keep to one line, ending in `…` when the title is cut; other rows wrap their full title.
- A failed row lists its `failure` items below it.
- A row is `invalid` when its frontmatter is missing or unreadable, or its `state` is missing or unknown.
- A group with a running or failed task is open, and every other group is closed.
- Select a group header to open or close the group; the group keeps your choice until the session ends.
- The pane reads the folder every two seconds and never writes to it.
- When a read of the folder fails while the folder still exists, the pane keeps the tasks it shows.

In a narrow terminal, Claude Code can hold back a pane that opens at session start, and `/task-progress` opens it at any width.
The pane is tested with Claude Code 2.1.332.
Pi has a [panel](#task-progress-panel-in-pi) instead, and Codex has neither.

### Task progress panel in Pi

In Pi 1.7.0 or later, a floating panel at the right edge of the terminal shows the same groups, markers, done counts, and failure items.
Install it from a local checkout:

```sh
pi install ./plugins/task-executor
```

- The panel reads `action-items/agent-tasks/` under the folder where the Pi session runs, every two seconds, and never writes to it.
- The panel opens at each session start, also after `/new`, `/resume`, and `/reload`, when the folder holds at least one task file, and the editor keeps the keyboard.
- A panel that opened at session start shows only while the terminal is at least 120 columns wide, and appears or hides when a resize crosses that width.
- `/task-progress` opens the panel at any time, also when the folder is empty or missing, and from then on the panel shows at any width.
- It is 48 columns wide, or as wide as a narrower terminal, and in fullscreen mode it ends above the editor.
- Until you choose otherwise, a group with a running or failed task is open, and every other group is closed.
- `/task-progress` gives the panel the keyboard, also when the panel is already open.
- While the panel has the keyboard, it shows the title of the selected group in inverse video, and in a terminal without styles, such as with `FORCE_COLOR=0`, it puts `▶` in place of the card's left edge beside that title.
- Up and Down select the previous or next group and scroll the list.
- When an open group is taller than the panel, Up and Down first scroll through the rest of the group by half the visible list height per press, rounded down, with a minimum of one row, and the next press selects the next group.
- Enter opens or closes the selected group, and a group that opens shows its whole card when it fits in the panel, and otherwise its title and as many of its first tasks as fit.
- In fullscreen mode, the panel hides while text is selected and stays hidden after you release the mouse.
  Click in the chat to clear the selection, or run `/task-progress` to clear it and show the panel at any width.
- In fullscreen mode, a click on a group title opens or closes the group, also while the editor has the keyboard.
- A group keeps your choice until the session ends, also after `/reload`, and the panel stores the choice nowhere on disk.
- Escape returns the keyboard to the editor and keeps the panel open, and `q` closes the panel.
- The panel exists only in Pi's interactive terminal mode.

### tdd

For features and bug fixes, `tdd` writes and runs tests before implementation, confirming they fail because the required behavior is missing.
It makes the smallest correct change, confirms the tests pass, and refactors while green.
Related cases can run together, including boundaries and failure paths.

When adding tests to working code, `tdd` shows they reject an incorrect result and pass for the original behavior.
It can try a targeted mutation if test sensitivity is unclear.

The skill chooses how often to run checks based on risk, speed, and cost.
It reports the affected suite's result for the finished change, any alternative evidence, and remaining gaps.

## Requirements

- The `project-advisor` plugin produces the task files.

## Usage

Use the current host's skill invocation syntax.
The selected model provider does not change that syntax or supply another host's tools.

### Claude Code

```text
/task-executor:implement action-items/agent-tasks/01-short-task-title.md
/task-executor:tdd add a retryOperation helper that retries three times
```

### Codex

Use an explicit `$` mention with the plugin installed:

```text
$task-executor:implement action-items/agent-tasks/01-short-task-title.md
```

### Pi coding agent

Install the repository's Pi bundle:

```sh
pi install git:github.com/dhohner/clankers
```

From a local checkout, install task executor:

```sh
pi install ./plugins/task-executor
```

The package exposes `implement` and `tdd` through Pi's installed skill catalog, and adds the [task progress panel](#task-progress-panel-in-pi).

## Learn more

The plugin bundles the [`implement`](./skills/implement/SKILL.md) and [`tdd`](./skills/tdd/SKILL.md) skills.

## Authors

[dhohner](https://github.com/dhohner)
