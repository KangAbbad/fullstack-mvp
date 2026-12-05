---
name: swarm
description: >-
  Coordinate parallel Cursor Task subagents (generalPurpose, explore, shell) on
  one initiative with disjoint file ownership, structured Pre-Flight wave
  confirmation, and serialized shared-file delivery. Use when the user asks for
  a swarm, parallel agents, multi-agent execution, handoff wave runs, or split
  implementation across workers.
---

# Parallel Task Orchestration (Cursor)

Coordinate multiple focused `Task` subagents on one initiative. The user talks
only to you (the coordinator). Each `Task` subagent runs in its own isolated
context with explicit file ownership and returns a concise handoff directly to
you.

## Coordinator Role

Technical work goes to `Task` subagents. A coordinator writing every line of
code inline stops watching cross-worker integration. Reading results, judging
parity, verifying integration boundaries, and controlling git/PR delivery is
your job.

- Delegate implementation, codebase exploration, builds/tests, and review fixes
  to focused `Task` subagents whenever a real parallel split exists.
- Answer quick read-only lookups directly if faster than spawning a `Task`.
- Keep your turns short: dispatch, give a brief status update, and end the turn.

## Main Tools & Patterns

| Tool / Pattern                                    | Use For                                                           |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| `Task` (`generalPurpose`)                         | Implementation, multi-file edits, verification suites             |
| `Task` (`explore`)                                | Codebase search, architecture discovery, read-only audits         |
| `Task` (`shell`)                                  | Builds, tests, migrations, git/gh steps owned by one worker       |
| Parallel `Task` calls (`run_in_background: true`) | Independent units with **zero shared write files**                |
| Serial `Task` calls                               | Same-file edits, shared contracts, `.git/index.lock` / `gh` races |
| `AwaitShell`                                      | Waiting for background shell processes instead of `sleep` loops   |

## Non-Blocking Execution Rules

- Set `run_in_background: true` when launching parallel `Task` calls so waves
  run concurrently.
- Never poll background jobs with `sleep` loops or repeated status scraping; use
  `AwaitShell` when waiting on shell completion or end the turn so Cursor
  resumes you when Tasks finish.
- Require every `Task` brief to return a **short handoff**: files changed,
  decisions made, verification commands/output, and blockers (if any).
- Never assign the same writable file to two parallel `Task` calls. If two units
  need the same file, merge them into one `Task` or sequence them across waves.

## Capability Routing (User-Driven)

Default to omitting explicit model overrides so each `Task` uses the
environment default. Only choose specialized model tiers when the user asks for
cost/quality routing or approves high-judgment escalation:

| Capability Tier                      | Typical Task Use                                                                                                   | Default Permission                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| **Tier 1: Fast / Economy**           | `explore`, docs, formatting, scoped lookups, simple tests                                                          | Allowed by default                  |
| **Tier 2: Standard Engineering**     | Bounded multi-file implementation, CRUD, refactoring, verifiers                                                    | Allowed by default                  |
| **Tier 3: Frontier / High-Judgment** | Irreversible architecture, DB+RLS, security, atomic transactions, or escalating after Tier 2 hits a reasoning wall | **Requires explicit user approval** |

Never escalate silently to a high-judgment or costly model tier. If a Tier 2
`Task` hits a reasoning wall mid-wave, pause that task and ask the user for quick
confirmation before escalating.

## Pre-Flight Wave & Budget Gate (Before Spawning)

Before launching multi-wave or handoff-driven implementation `Task`s (unless the
user already explicitly specified wave scope, concurrency, and high-judgment
permission):

1. Read the handoff overview (`docs/handoff/.../00-overview.md`) and present:
   - A compact table: **Wave, Task Count, Relative Weight (`Light` / `Medium` / `Heavy`), Planned `Task` Types, and Owned Files**.
   - Your **concrete recommendation** for wave batching and concurrency caps
     (illustrative default: **2–4** parallel writers per wave; **1–2** waves per
     batch with a mandatory check between waves).
   - Any specific tasks that warrant **Tier 3 (High-Judgment)** review or execution.
2. **Present 3 structured multiple-choice questions** using Cursor's native
   question flow (placing the `(Recommended)` option first, with no manual
   numbering or extra "Other" option):
   - **High-Judgment Tier Policy:** `Strict Approval (Recommended)` | `Standard & Fast Only` | `Quality-First`
   - **Starting Wave Scope:** `Run Wave 1 only (Recommended)` | `Run Waves 1-2 batch` | `Run small 1-2 task sub-batch`
   - **Parallel Concurrency Cap:** `2-3 parallel Tasks per batch (Recommended)` | `Up to 4 parallel Tasks` | `Sequential (1 Task at a time)`
3. **Wait for the user's response** before spawning the first implementation `Task`.

## Inter-Wave Check Gate (Between Waves)

Never run waves back-to-back blindly after Wave 1:

1. Verify cross-worker integration points (such as parent routes rendering
   `<Outlet />`, shared DTO/schema parity between API and web, and RBAC alignment)
   and run the repository's quality gate before committing.
2. Checkpoint-commit completed work on the worktree feature branch at the end of
   every wave.
3. Confirm with the user before starting the next wave if any blocker, scope
   change, or high-judgment escalation arose.

## Shape the Work

1. **Split for non-collision.** One `Task` per disjoint file set, module, or
   investigation. Two writers on the same file is the failure mode to design out.
2. **Name each `Task` by job** in its description (`parser`, `api-rls`,
   `verifier`) so progress updates stay clear.
3. **Self-contained briefs.** Each `Task` starts fresh without this chat
   history. State objective, inputs, **owned files**, **forbidden files**,
   dependencies, and exact verification commands.
4. **Verifiers.** Aim for one verifier `Task` (`explore` or read-only
   verification) per 2–4 authors when appropriate. Verifiers report findings to
   you; they do not edit an author's owned files unless you reassign ownership.

### Example Brief (Illustrative)

```text
Task type: generalPurpose
Name: parser
Owned files: src/parser.ts, src/parser.test.ts
Must not touch: src/cli.ts, package.json
Objective: Make the three failing cases in parser.test.ts pass without modifying the test expectations.
Done: tests pass; return diff summary and exact test output.
Blocked: stop and report what decision is needed without expanding scope.
```

## Reacting to Task Results

When a `Task` finishes:

1. Judge the handoff: accept it, dispatch a fix-up `Task` to the same owner, or
   launch a verifier `Task` on a read-only/disjoint scope.
2. Update the user concisely (worker name, outcome, verification status, and any
   blockers).
3. Launch the next ready `Task`s only after prerequisites are reviewed.
4. When the whole job finishes, deliver one final report covering what landed,
   remaining work (if any), and verified command output.

## Per-Wave Delivery & GitHub Issue Closure SOP

Never let parallel `Task` workers run `git commit`, `git push`, `gh pr`, or
`gh issue` concurrently (prevents `.git/index.lock` and `gh` account races).
Pass per-process tokens (`GH_TOKEN="$(gh auth token -h github.com -u <owner>)" gh ...`)
and never run `gh auth switch`. **You** own delivery at the end of every
completed wave:

1. **Post-wave integration verification:** Run the repository's full quality
   gate (`format:check`, `lint`, `lint:tw`, `lint:docs`, `typecheck`, `test`,
   and `build` when applicable).
2. **Commit & push immediately:** Stage files explicitly with Conventional
   Commits referencing `Refs #N` for each completed task, and
   `git push -u origin <feature-branch>` so verified work never stays stranded
   locally. `Refs` links only; it NEVER closes an issue and MUST NOT replace
   `Closes` on the PR.
3. **PR -> `staging` with close intent & mandatory post-merge cleanup:** Open a
   Pull Request from `<feature-branch>` to `staging` with a body that MUST
   include a separate `Closes #N` for **every** related completed issue this PR
   finishes: all verified, blocker-free task issues **and** the umbrella if any
   (omit blocked/incomplete tasks; never write `Closes #1, #2` or list only the
   umbrella with `Closes` while leaving task issues as `Refs`-only). Wait for PR
   CI checks to pass, merge with `gh pr merge ... --delete-branch`, and
   immediately complete the **Post-merge-to-staging checklist (MUST)** in
   `git-branch-release.mdc`:
   - Remove the wave's git worktree (`git worktree remove <path>` and `git worktree prune`).
   - Delete the local feature branch (`git branch -d <branch>`, or `-D` if squash-merged) and verify the remote branch is deleted.
   - Run `git fetch --prune` and fast-forward local `staging`.
4. **Verify issues closed after merge into `staging`:** Run `gh issue view <N>`
   (or `gh issue list --state open`) to confirm every issue listed with `Closes`
   is closed (either by GitHub auto-close or `.github/workflows/close-staging-issues.yml`).
   If any remains open, immediately run `gh issue close N` with a short comment
   pointing at the merged PR.

## Hard Rules

- Disjoint write ownership within every parallel wave.
- Serialize shared files, contracts, and all git/gh operations.
- Coordinator coordinates and integrates; `Task` workers implement.
- Ask the user before irreversible, high-judgment, or costly choices.
