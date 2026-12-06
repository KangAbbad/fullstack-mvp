# Task 02: Add Dependabot Configuration for GitHub Actions and npm

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Add `.github/dependabot.yml` to both the root repository and `template/` so SHA-pinned GitHub Actions and JavaScript dependencies receive automated weekly update pull requests targeting `staging`.

## Context & Constraints

- Because workflows will pin actions to immutable 40-character commit SHAs, Dependabot is required to keep action versions current and receive security patches automatically.
- Target branch for Dependabot PRs must be `staging` (the integration branch) so updates never open PRs directly against `main`.
- Group minor and patch updates to avoid PR noise while keeping security updates timely.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `.github/dependabot.yml`
- `template/.github/dependabot.yml`

## Implementation Steps

1. Create `.github/dependabot.yml` with `version: 2` and two update entries:
   - `package-ecosystem: "github-actions"`, `directory: "/"`, `target-branch: "staging"`, `schedule.interval: "weekly"`, with commit message prefix `chore(ci)` and grouped updates.
   - `package-ecosystem: "npm"`, `directory: "/"`, `target-branch: "staging"`, `schedule.interval: "weekly"`, with commit message prefix `chore(deps)` and grouped minor/patch updates.
   - Also include `directory: "/template"` for `npm` in the root `.github/dependabot.yml` so starter dependencies stay tracked.
2. Create `template/.github/dependabot.yml` with `version: 2` targeting `staging` for `github-actions` (`directory: "/"`) and `npm` (`directory: "/"`).
3. Validate YAML syntax for both files.

## Acceptance Criteria

- [ ] Both `.github/dependabot.yml` and `template/.github/dependabot.yml` are valid Dependabot v2 YAML files.
- [ ] Both specify `target-branch: "staging"` and cover `github-actions` plus `npm` ecosystems.
- [ ] No secrets, tokens, or repo-specific hardcoded slugs appear in `template/.github/dependabot.yml`.

## Verification

```bash
node -e "import('fs').then(fs => { for (const f of ['.github/dependabot.yml', 'template/.github/dependabot.yml']) { const t = fs.readFileSync(f, 'utf8'); if (!t.includes('github-actions') || !t.includes('target-branch: staging')) throw new Error('Invalid ' + f); } console.log('OK'); })"
```
