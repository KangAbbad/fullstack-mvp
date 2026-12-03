---
name: session-handoff
description: >-
  Use this skill when the user wants to continue the current work in a fresh
  session, asks for a handoff prompt, or says the context is getting too long.
  It extracts every conversation turn pair, has the user confirm which points to
  carry over through `ask_question`, and builds a clean copy-ready prompt for the
  new session.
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
- NEVER copy the global rules from `AGENTS.md` into the prompt. The new session
  loads them on its own.
- ALWAYS present candidate points through the built-in `ask_question` tool.
  Plain-text lists do not count as confirmation. If the tool is unavailable,
  ask in plain text and wait for an explicit reply before building the prompt.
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

## Workflow

### 1. Exhaustive Turn-Pair Extraction

1. Collect every `user` + `assistant` pair from the start of the session to the
   latest message.
2. If the session is long or the context was compacted, read the session
   transcript so no pair is missing (in Antigravity: `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl`). When a line has `truncated_fields`, read the matching
   line in `transcript_full.jsonl`.
3. Write a one-line gist per pair, in order, without censoring topics.
4. Collect the real workspace state that matters: `git status`, the active
   branch or worktree, and related issues or PRs.

### 2. Mandatory User Confirmation via `ask_question`

1. Show all gists with `ask_question` using `is_multi_select: true`. Split into
   several questions when there are many points.
2. Let the user pick which points must reach the handoff prompt.
3. If the goal or first action of the new session is not explicit, ask for it in
   the same call.

### 3. Build Clean Handoff Prompt

Write one copy-ready markdown block that follows
[prompt-template.md](./resources/prompt-template.md). Use only the points the
user selected plus the relevant workspace state. Drop anything the user did not
select, even if it seems useful.

## Verify Before Reporting

Check the prompt against the Explicit Invariants: every selected point appears,
no unselected point does, no secret or raw stack trace is present, and one
concrete first action is named.
