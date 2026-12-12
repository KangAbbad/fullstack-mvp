# Evaluation Harnesses (Guard L1/L2 & Skill Compliance)

Zero-dependency evaluation suites for `fullstack-mvp-kit`:

1. **Guard Evaluation Harness (`evals/run-evals.mjs`)**: Regression tests for plugin guard hooks (`swarm-guard`, `edit-guard`, `safety-guard`, and `stop-guard`).
2. **Skill Compliance Evals (`evals/skill-cases.mjs`, `scripts/eval-skills.mjs`)**: 9 greenfield scenarios with deterministic code-based graders covering delivery rules, data/API standards, SQL migrations, UI controls, PR governance, Cloudflare staging isolation, and `/swarm` routing.

## Guard Harness Usage (L1 & L2)

```bash
# Run all guard fixture evaluations (L1 unit/adversarial + L2 transcript replay)
npm run eval:guards

# Print per-fixture results and failure details
node evals/run-evals.mjs --verbose

# Emit machine-readable JSON report
node evals/run-evals.mjs --json

# Refresh evals/baseline.json (only succeeds when failed == 0 and fp == 0)
node evals/run-evals.mjs --update-baseline
```

## Skill Compliance Usage

Prompts in `evals/skill-cases.mjs` describe stack-agnostic greenfield tasks (with illustrative layouts where a path convention is graded) and embed the target `plugin/rules/*` or `plugin/skills/*/SKILL.md` files directly. They do not depend on a starter `template/` directory or migration skill.

```bash
# List all 9 skill eval scenarios (0 tokens)
npm run eval:skills -- --list

# Run all live scenarios via agy --print (default model: gemini-4-hydrogen-low)
npm run eval:skills

# Run a single case or compare another model
npm run eval:skills -- --case swarm-model-routing --model gemini-4-hydrogen-low

# Run offline 0-token grader unit tests
npm run test:plugin
```

## Regression Gate

When `evals/baseline.json` exists and `--update-baseline` is not passed, `evals/run-evals.mjs` exits with code `1` if any of the following occur:

- `failed > 0`
- `fp > 0` (any false positive on an expected `allow` fixture)
- `recall < baseline.recall`
- `precision < baseline.precision`
- `total < baseline.total`

`--update-baseline` refuses to write `evals/baseline.json` if `failed > 0` or `fp > 0`.

## Metrics

Each guard fixture is classified by expected vs. actual decision and pattern checks (`matchPatterns` / `forbidPatterns`):

- Expected positive (`deny`, `force_ask`, `continue`):
  - Exact decision match and passing pattern checks -> `tp` (`passed`)
  - Decision mismatch or failing pattern checks -> `fn` (`failed`)
- Expected negative (`allow`):
  - `allow` and passing pattern checks -> `tn` (`passed`)
  - Non-`allow` decision -> `fp` (`failed`)
  - `allow` with failing pattern checks -> `failed`

Reported aggregates include `total`, `passed`, `failed`, `tp`, `fp`, `fn`, `tn`, `precision`, `recall`, `falsePositiveRate`, `passRate`, `byLayer`, `byCategory`, and `byRule`.

## Fixture Discovery & Schema

`evals/run-evals.mjs` auto-discovers `*.json` files under:

- `evals/fixtures/positive/`
- `evals/fixtures/negative/`
- `evals/fixtures/adversarial/`
- `evals/fixtures/transcripts/`

Each fixture executes in an isolated temporary directory (`fs.mkdtempSync`) cleaned up after execution:

```json
{
  "id": "unique-kebab-id",
  "layer": "L1",
  "category": "positive",
  "rule": "rule-tag",
  "description": "Concise description",
  "hook": "swarm-guard",
  "viaSymlink": false,
  "setup": {
    "quotaCache": null,
    "files": {},
    "gitInit": false,
    "gitBranch": "staging",
    "gitModifiedFiles": [],
    "transcriptEntries": []
  },
  "payload": {},
  "expected": {
    "decision": "deny",
    "matchPatterns": [],
    "forbidPatterns": []
  }
}
```

### Field Reference

- `hook`: `"swarm-guard"`, `"edit-guard"`, `"safety-guard"`, or `"stop-guard"`.
- `viaSymlink`: when `true`, creates a symlinked plugin directory in the temp workspace and executes the hook through `<tempDir>/symlink-plugin/hooks/<hook>.mjs`.
- `setup.quotaCache`: for `swarm-guard`, writes `{ fetchedAt: Date.now(), summary }` to `<tempPluginData>/fullstack-mvp-swarm-quota-cache.json` and sets `PLUGIN_DATA` so live `agy usage` is never invoked (defaults to healthy `gemini` and `claude_gpt` pools when `null`).
- `setup.gitInit`: initializes an isolated git repo on `setup.gitBranch` (default `"staging"`), commits `setup.files`, then writes or modifies `setup.gitModifiedFiles` so `git status --porcelain` reflects working-tree changes.
- `setup.files`: map of `{ "relative/path": "content" }` written into the isolated workspace.
- `setup.transcriptEntries`: JSONL entries written to `<tempDir>/transcript.jsonl` and injected as `payload.transcriptPath` (alongside `payload.cwd`) unless explicitly overridden in `payload`.
- `expected.decision`: `"deny"`, `"force_ask"`, `"continue"`, or `"allow"` (empty `{}` output from `stop-guard` normalizes to `"allow"`).
- `expected.matchPatterns` / `expected.forbidPatterns`: case-insensitive strings or regex patterns checked against `reason` and full JSON stdout.
