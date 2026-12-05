---
name: session-handoff
description: >-
  Builds a clean copy-ready handoff prompt for a fresh Cursor session from the
  current conversation. Use when the user wants to continue work in a new chat,
  asks for a handoff prompt, says context is too long, or requests
  session-handoff. Confirms which points to carry over before writing the prompt.
---

# Session Handoff

Build a clean handoff prompt for a new session from the full history of the
active session. The user decides what is carried over. The agent never decides
what to drop.

## Explicit Invariants

- NEVER filter or discard a conversation turn pair before the user confirms the
  list.
- NEVER include secrets, tokens, passwords, or raw stack traces in the prompt.
  Describe them instead (for example, "the deploy fails with an auth error").
- NEVER copy the global rules from `AGENTS.md` or `.cursor/rules/*.mdc` into
  the prompt. The new session loads them on its own.
- ALWAYS present candidate points using Cursor's native structured question flow
  (or a numbered multi-select checklist in chat when no interactive question UI
  is available) and wait for explicit user selection before building the prompt.
  Never treat an unconfirmed dump of points as confirmation.
- ALWAYS state one concrete first action in the prompt. Ask the user when it is
  not explicit.

## Adaptive Principles

- Summarize each turn pair objectively and chronologically. A summary states
  what was asked, decided, or changed, not whether it seems important.
- Batch candidate points so the user can scan each question quickly. Choose the
  batch size from the total count and the length of each point.
- Prefer the actual workspace state over remembered state. Re-read it before
  writing the prompt.
- All quoted wording, branch names, and error descriptions in this skill and
  its template are illustrative only. Adapt them to the active project.
- Keep the final prompt small. It should hold what the new session cannot
  rediscover cheaply.

## Transcript Sources (Cursor)

1. Prefer the **conversation summary already in context** for this chat: list
   every `user` + `assistant` turn pair in order.
2. If the session was compacted or pairs are missing, read the workspace's
   Cursor agent transcript if available in context, or ask the user to confirm
   gaps from memory or paste critical context.
3. Collect real workspace state: `git status`, active branch or worktree, and
   related issues or PRs.

## Workflow

### 1. Exhaustive Turn-Pair Extraction

1. Collect every `user` + `assistant` pair from the start of the session to the
   latest message (within available context).
2. Write a one-line gist per pair, in order, without censoring topics.
3. Collect the real workspace state that matters (`git status`, branch/worktree,
   and related issues or PRs).

### 2. Mandatory User Confirmation

1. Present all gists through Cursor's structured multi-select question flow (or
   as a numbered checklist in chat when no interactive question UI is available,
   splitting into batches when there are many points):

   ```text
   Which points should carry into the new session? Reply with numbers.
   1. ...
   2. ...
   3. ...
   ```

2. Let the user pick which points must reach the handoff prompt.
3. If the goal or first action of the new session is not explicit, ask for it in
   the same turn.

### 3. Build Clean Handoff Prompt

Write one copy-ready markdown block that follows
[prompt-template.md](./resources/prompt-template.md). Use only the points the
user selected plus the relevant workspace state. Drop anything the user did not
select, even if it seems useful.

## Verify Before Reporting

Check the prompt against the Explicit Invariants: every selected point appears,
no unselected point does, no secret or raw stack trace is present, and one
concrete first action is named.
