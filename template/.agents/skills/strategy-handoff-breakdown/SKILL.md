---
name: strategy-handoff-breakdown
description: >-
  Use this skill when the user wants to break down an implementation strategy
  or technical plan into the smallest atomic, parallelizable "puzzle-level"
  individual task files and save them as handoff documentation under
  `docs/handoff/{YYYYMMDD}-{title}`.
---

# Strategy Handoff Breakdown

Break down an agreed implementation strategy into atomic, self-contained task
files so multiple developers or agents can execute them in parallel with minimal
coordination overhead.

## Output Location

Save all generated files inside the active workspace at:

```text
docs/handoff/{YYYYMMDD}-{title}/
├── 00-overview.md
├── 01-{task-slug}.md
├── 02-{task-slug}.md
└── ...
```

- `{YYYYMMDD}`: Current local date (for example `20261125`).
- `{title}`: Short lowercase kebab-case slug summarizing the feature or
  initiative (for example `auth-refactor` or `invoice-export`).

## Workflow

### 1. Extract Scope and Boundaries

Review the strategy discussion and identify:

- End goal and architectural constraints.
- Shared contracts or interfaces (types, schemas, API shapes) that multiple
  tasks depend on.
- All files or modules that will be created or modified.

### 2. Decompose to Puzzle-Level Tasks

Split the work into the smallest independent units ("puzzle pieces") that can
be implemented and verified on their own:

- **Single responsibility**: One task covers one cohesive change (a single
  component, endpoint, migration, utility, or test suite).
- **Parallel-safe file ownership**: Avoid assigning the same file to two tasks
  in the same parallel wave. If two changes must touch the same file, either
  merge them into one task or sequence them across waves.
- **Explicit contracts first**: Put shared types, schemas, or interface
  definitions into Wave 1 so downstream tasks can run in parallel against a
  stable contract.
- **Self-contained context**: Each task file must contain enough context that
  an implementer does not need to read the original chat transcript.

### 3. Group into Execution Waves

Organize tasks into waves:

- **Wave 1**: Tasks with no dependencies (can all start in parallel).
- **Wave 2+**: Tasks that depend on specific Wave 1 outputs (list exact task
  IDs in `Depends On`).

### 4. Write the Handoff Files

1. Create `00-overview.md` following [overview-template.md](./resources/overview-template.md).
2. Create one file per task (`01-{slug}.md`, `02-{slug}.md`, ...) following
   [task-template.md](./resources/task-template.md).

### 5. Verify Before Reporting

Check the generated handoff folder before finishing:

- Every task from the strategy is accounted for in `00-overview.md`.
- No circular dependencies exist between tasks.
- Parallel tasks in the same wave have non-overlapping target files.
- Every task includes concrete verification or acceptance criteria.

### 6. Commit & Push Handoff, Then Hand Off to Isolated Worktree

Before starting implementation (`/swarm` or manual execution):

1. **Confirm target branch with the user** (default: `staging`, unless the user specifies another branch).
2. After confirmation, commit only the generated `docs/handoff/{YYYYMMDD}-{title}/` files using a Conventional Commit (for example `docs(handoff): add {title} task breakdown`) and push to the confirmed branch (if a remote `origin` is configured; otherwise commit locally and inform the user).
3. Recommend starting `/swarm` (or implementation) in an **isolated git worktree on a new feature branch** branched from that base branch (`staging`), so parallel workers can read the committed handoff files while keeping the primary `staging` working tree clean.
