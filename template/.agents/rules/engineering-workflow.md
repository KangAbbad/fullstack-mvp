---
trigger: always_on
---

# Engineering Workflow and Delivery Discipline

- **Discuss and plan before editing:** During discussion, auditing, or strategy sessions, report findings or plans first and wait for explicit approval before modifying code.
- **Research before settling:** When facing technical constraints, library limitations, or awkward UX behavior, consult official documentation and established patterns before accepting suboptimal defaults or workarounds.
- **Branch and release governance:** Treat `staging` as the integration branch and work on feature branches for non-trivial changes. Never push or merge directly to `main`; production releases go through a Pull Request from `staging` to `main` after all CI checks pass. Delete merged local and remote feature branches once landed.
- **Commit hygiene and environment separation:** Group related changes into focused Conventional Commits (`feat:`, `fix:`, `perf:`, `refactor:`, `chore:`, `docs:`, `test:`, or `feat!:` / `BREAKING CHANGE:` for breaking changes). Never lump unrelated topics (e.g., `docs` + `feat` + `chore`) into a single bulk `git add -A` commit—stage files explicitly per logical unit. Never commit secrets, tokens, passwords, or environment credentials. Keep environment variable templates, resources, and secrets cleanly separated per mode (`local + docker`, `local + remote`, `staging`, `production`) with usage comments.
- **App versioning and releases:** Follow locked monorepo SemVer (`v0.x.y` pre-launch, `v1.0.0` at production go-live) automated via `release-please` on `main`. Never manually edit `CHANGELOG.md` or manually bump `package.json` versions when `release-please` manages releases—rely on accurate Conventional Commits so Release PRs, Git tags, and GitHub Releases stay accurate. Surface the active app version in health/build metadata for traceability.
- **Tooling alignment:** Respect each repository's established runtime, package manager, formatter, and linters without introducing conflicting tooling or duplicating global skills/plugins into the repository.
- **Infrastructure access:** Prefer designated project MCP servers before falling back to CLI profiles, and never run unprofiled mutating cloud CLI commands.
- **Live staging development and test isolation:** Build and verify new CRUD features directly against the live staging environment rather than isolated mock APIs so production adaptation stays seamless, then clean up any test records created during verification. Keep automated unit and CI test suites isolated from remote databases.
- **Multi-file coordination:** For large features or cross-cutting refactors, break the work into conflict-free parallel tasks with disjoint file ownership before executing.
- **Mandatory quality gate:** Before committing or opening a PR, ensure formatting, linting (including CSS/utility class checks when configured), typechecking, tests, and builds all pass cleanly.
