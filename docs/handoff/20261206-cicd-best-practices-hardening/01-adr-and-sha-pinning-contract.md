# Task 01: Record ADR 0010 for CI/CD Supply-Chain Security, Environments, and Rollback

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Create `template/docs/adr/0010-cicd-supply-chain-environments-and-rollback.md` and register it in `template/docs/adr/README.md` so every generated project documents the CI/CD hardening invariants adopted from GitHub Actions best practices.

## Context & Constraints

- `template/docs/adr/0005-cloudflare-staging-env-and-cicd-isolation.md` already defines Wrangler environment isolation (`top-level` production vs `env.staging`). ADR 0010 builds on ADR 0005 rather than replacing it.
- Highest existing template ADR is `0009-explicit-owner-member-tenant-onboarding.md`.
- Keep prose clear, direct, and compliant with `node scripts/lint-docs.mjs` (avoid formulaic wording and em dashes).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/docs/adr/0010-cicd-supply-chain-environments-and-rollback.md`
- `template/docs/adr/README.md`

## Implementation Steps

1. Read `template/docs/adr/0000-template.md`, `template/docs/adr/0005-cloudflare-staging-env-and-cicd-isolation.md`, and `template/docs/adr/README.md` to match the existing Indonesian ADR format and conventions.
2. Create `template/docs/adr/0010-cicd-supply-chain-environments-and-rollback.md` covering:
   - Immutable 40-character commit SHA pinning for all third-party GitHub Actions plus automated Dependabot updates.
   - Least-privilege `GITHUB_TOKEN`, explicit `timeout-minutes`, and `concurrency` guards across workflows.
   - Composite toolchain setup action with dependency caching (`~/.bun/install/cache`) and parallelized CI jobs (`Static Checks`, `Integration & RLS Tests`, `Build`) with JUnit/coverage artifact uploads.
   - GitHub Environments (`staging` and `production`) for branch restrictions, environment-scoped secrets, and required reviewers before production deployment.
   - Post-deployment health checks (`STAGING_HEALTHCHECK_URL`, `PROD_HEALTHCHECK_URL`) with automated `wrangler rollback --yes` on failure.
   - Trade-offs (for example, Cloudflare Workers still uses Account API Token because native OIDC federation is unavailable for Wrangler; Dependency Review and CodeQL are free on public repos and require GHAS on private repos).
3. Add the ADR 0010 entry to `template/docs/adr/README.md`.

## Acceptance Criteria

- [ ] `template/docs/adr/0010-cicd-supply-chain-environments-and-rollback.md` follows the template structure (`Status`, `Date`, `Context`, `Decision`, `Alternatives Considered`, `Consequences`).
- [ ] `template/docs/adr/README.md` lists ADR 0010 with a valid relative link.
- [ ] `node scripts/lint-docs.mjs` passes with zero warnings or errors.

## Verification

```bash
node scripts/lint-docs.mjs
npm run test:docs
```
