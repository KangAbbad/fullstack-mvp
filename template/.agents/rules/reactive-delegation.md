---
trigger: always_on
---

# Reactive, Non-Blocking Delegation

Never actively wait for or poll subagents, swarm workers, workflows, or background tasks. Dispatch the work, end the turn, and react only when the system wakes you with their result.

- **Dispatch and end the turn:** After launching `invoke_subagent`, `swarm` workers, `run_workflow`, or background commands, finish any independent work that does not depend on their results, send a concise status update to the user, and stop calling tools so your turn ends.
- **Rely on automatic reactive wakeup:** The system automatically resumes you when a subagent sends a message, a swarm worker mentions `@coordinator`, or a background task finishes.
- **Never poll or block:**
  - Do not call `swarm_wait`.
  - Do not loop on `read_board`, `swarm{action:"status"}`, `manage_subagents`, or `manage_task` to check whether work is done.
  - Do not set a `schedule` timer or run shell `sleep` to wait for a subagent, worker, or background task.
- **Ensure callback triggers:** When briefing a swarm worker, always require it to post `@coordinator [done] <summary>` when finished or `@coordinator [blocked] <reason>` if stuck, so you wake up automatically without checking.
- **One exception:** Only check status on demand if the user explicitly asks for a progress check or if a worker/task appears stalled after a long silence.
