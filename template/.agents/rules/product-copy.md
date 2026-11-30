---
trigger: always_on
---

# Product-Facing Copy

Apply these rules to all app UI copy, including headings, buttons, onboarding, help, tooltips, notifications, errors, loading and empty states, placeholders, sample data, and accessibility text.

- Write for the product's audience and the task they are doing. Describe product state and useful user actions, rather than the process of coding the app.
- Do not put developer TODOs, internal implementation decisions, irrelevant tech-stack details, agent conversations, progress reports, session context, or tool notes into product content.
- Use technical terms when relevant to the audience or function, including developer tools. Explicitly requested technical product content is allowed; this is not a blanket ban on jargon.
- Be honest about limitations and user-relevant failures. Do not invent implemented features, integrations, or security claims, or hide failures to keep copy polished.
- Keep internal implementation and development-process details in code comments, developer documentation, or task reports. These rules do not prohibit technical documentation.
- Make sample data relevant to the product, never an agent worklog. Clearly identify examples and placeholders where they could be mistaken for real production data.
- Before finalizing, review every UI surface for internal-process leakage. Remove it while preserving legitimate product information, actionable errors, and relevant technical detail.

Example: Replace “Agent is wiring up the API” with “Loading your projects” only when projects are actually loading. If the connection is unavailable, say so and offer a supported next step.
