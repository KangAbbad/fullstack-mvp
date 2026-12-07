import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, describe, it } from "node:test";

import {
  buildSetupStartPlan,
  detectPackageManager,
  evaluateStepReadiness,
  parseSetupStartArgs,
  runSetupStart,
} from "../template/scripts/setup-start.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const SCRIPT_PATH = join(ROOT, "template", "scripts", "setup-start.mjs");
const TEMPLATE_PKG_PATH = join(ROOT, "template", "package.json");
const tempDirs = [];

function makeTempProject({ pm = "bun" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), `setup-start-${pm}-`));
  tempDirs.push(dir);
  if (pm === "bun") {
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "demo", packageManager: "bun@1.4.2" }),
      "utf8",
    );
  } else if (pm === "pnpm") {
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "demo" }),
      "utf8",
    );
    writeFileSync(
      join(dir, "pnpm-workspace.yaml"),
      "packages:\n  - 'apps/*'\n",
      "utf8",
    );
  } else if (pm === "npm") {
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "demo" }),
      "utf8",
    );
    writeFileSync(join(dir, "package-lock.json"), "{}\n", "utf8");
  }
  return dir;
}

describe("template/scripts/setup-start.mjs", () => {
  after(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("passes Node.js syntax check and registers setup:start in template/package.json", () => {
    const syntax = spawnSync(process.execPath, ["--check", SCRIPT_PATH], {
      encoding: "utf8",
    });
    assert.equal(syntax.status, 0, syntax.stderr);

    const pkg = JSON.parse(readFileSync(TEMPLATE_PKG_PATH, "utf8"));
    assert.equal(pkg.scripts?.["setup:start"], "node scripts/setup-start.mjs");
  });

  it("parses --dry-run, --force, --help, and rejects unknown flags", () => {
    assert.deepEqual(parseSetupStartArgs([]), {
      dryRun: false,
      force: false,
      help: false,
    });
    assert.deepEqual(parseSetupStartArgs(["--dry-run", "--force"]), {
      dryRun: true,
      force: true,
      help: false,
    });
    assert.deepEqual(parseSetupStartArgs(["-f", "-h"]), {
      dryRun: false,
      force: true,
      help: true,
    });
    assert.throws(
      () => parseSetupStartArgs(["--unknown"]),
      /Unknown option "--unknown"/,
    );

    const helpRes = spawnSync(process.execPath, [SCRIPT_PATH, "--help"], {
      encoding: "utf8",
    });
    assert.equal(helpRes.status, 0);
    assert.match(helpRes.stdout, /Step 1\/4:.*setup:cloudflare/);
    assert.match(helpRes.stdout, /Step 4\/4:.*setup:check/);

    const badRes = spawnSync(process.execPath, [SCRIPT_PATH, "--bogus"], {
      encoding: "utf8",
    });
    assert.equal(badRes.status, 1);
    assert.match(badRes.stderr, /Unknown option "--bogus"/);
  });

  it("builds the 4-step plan in order with idempotent skip, --force, and --dry-run", () => {
    const plan = buildSetupStartPlan({
      readiness: { cloudflare: true, staging: false, github: true },
    });

    assert.deepEqual(
      plan.map((s) => `${s.step}/${s.totalSteps}:${s.npmScript}`),
      [
        "1/4:setup:cloudflare",
        "2/4:setup:staging",
        "3/4:setup:github",
        "4/4:setup:check",
      ],
    );
    assert.deepEqual(
      plan.map((s) => ({ id: s.id, action: s.action, reason: s.reason })),
      [
        { id: "cloudflare", action: "skip", reason: "already_configured" },
        { id: "staging", action: "run", reason: "needs_setup" },
        { id: "github", action: "skip", reason: "already_configured" },
        { id: "check", action: "run", reason: "always_run" },
      ],
    );

    const forced = buildSetupStartPlan({
      readiness: { cloudflare: true, staging: true, github: true },
      force: true,
      dryRun: true,
    });
    assert.ok(forced.every((s) => s.action === "run" && s.dryRun === true));
    assert.equal(forced[0].reason, "forced");
    assert.equal(forced[1].reason, "forced");
    assert.equal(forced[2].reason, "forced");
    assert.equal(forced[3].reason, "always_run");
  });

  it("evaluates step readiness and detects missing GitHub origin even when check exits 0", () => {
    assert.equal(evaluateStepReadiness("cloudflare", { status: 0 }), true);
    assert.equal(evaluateStepReadiness("cloudflare", { status: 1 }), false);
    assert.equal(evaluateStepReadiness("staging", { status: 0 }), true);
    assert.equal(evaluateStepReadiness("staging", { status: 1 }), false);

    assert.equal(
      evaluateStepReadiness("github", {
        status: 0,
        stdout:
          "  [OK] gh auth — Active account: octo\n  [OK] git origin — SSH remote: octo/app\n",
        stderr: "",
      }),
      true,
    );
    assert.equal(
      evaluateStepReadiness("github", {
        status: 0,
        stdout:
          "  [OK] gh auth — Active account: octo\n  [WARN] git origin — No GitHub origin remote configured in this directory\n",
        stderr: "",
      }),
      false,
    );
    assert.equal(
      evaluateStepReadiness("github", { status: 1, stdout: "", stderr: "" }),
      false,
    );
  });

  it("skips configured steps idempotently, always runs setup:check, and prints <pm> run dev", () => {
    const projectDir = makeTempProject({ pm: "pnpm" });
    assert.equal(detectPackageManager(projectDir), "pnpm");

    const calls = [];
    const logs = [];
    const errors = [];

    const res = runSetupStart({
      rootDir: projectDir,
      runCommand: (args, opts) => {
        calls.push({ args, inherit: Boolean(opts?.inherit) });
        if (args[0] === "scripts/setup-github.mjs" && args[1] === "check") {
          return {
            status: 0,
            stdout: "[OK] git origin — SSH remote: demo/app\n",
            stderr: "",
          };
        }
        return { status: 0, stdout: "", stderr: "" };
      },
      log: (line) => logs.push(line),
      error: (line) => errors.push(line),
    });

    assert.equal(res.ok, true);
    assert.equal(errors.length, 0);
    assert.deepEqual(
      calls.map((c) => c.args),
      [
        ["scripts/setup-cloudflare.mjs", "check"],
        ["scripts/setup-infra.mjs", "check"],
        ["scripts/setup-github.mjs", "check"],
        ["scripts/setup-infra.mjs", "check"],
      ],
    );
    assert.equal(calls[3].inherit, true);
    assert.deepEqual(
      res.results.map((r) => `${r.id}:${r.status}`),
      [
        "cloudflare:skipped",
        "staging:skipped",
        "github:skipped",
        "check:completed",
      ],
    );

    const output = logs.join("\n");
    assert.match(output, /Step 1\/4: Cloudflare Auth/);
    assert.match(output, /Step 2\/4: Local Env, Database & Hyperdrive/);
    assert.match(output, /Step 3\/4: GitHub Repo & Branch Protection/);
    assert.match(output, /Step 4\/4: Final Readiness Check/);
    assert.match(output, /Already configured \(skipped\)/);
    assert.match(output, /pnpm run dev/);
  });

  it("runs only incomplete steps in 1/4 -> 2/4 -> 3/4 -> 4/4 order", () => {
    const projectDir = makeTempProject({ pm: "bun" });
    const calls = [];

    const res = runSetupStart({
      rootDir: projectDir,
      runCommand: (args, opts) => {
        calls.push({ args, inherit: Boolean(opts?.inherit) });
        // Step 1 check: missing; Step 2 check: ready; Step 3 check: missing origin
        if (args[0] === "scripts/setup-cloudflare.mjs" && args[1] === "check") {
          return { status: 1, stdout: "", stderr: "" };
        }
        if (
          args[0] === "scripts/setup-infra.mjs" &&
          args[1] === "check" &&
          !opts?.inherit
        ) {
          return { status: 0, stdout: "", stderr: "" };
        }
        if (args[0] === "scripts/setup-github.mjs" && args[1] === "check") {
          return {
            status: 0,
            stdout:
              "[WARN] git origin — No GitHub origin remote configured in this directory\n",
            stderr: "",
          };
        }
        return { status: 0, stdout: "", stderr: "" };
      },
      log: () => {},
      error: () => {},
    });

    assert.equal(res.ok, true);
    assert.deepEqual(
      calls.map((c) => c.args),
      [
        ["scripts/setup-cloudflare.mjs", "check"],
        ["scripts/setup-cloudflare.mjs"],
        ["scripts/setup-infra.mjs", "check"],
        ["scripts/setup-github.mjs", "check"],
        ["scripts/setup-github.mjs"],
        ["scripts/setup-infra.mjs", "check"],
      ],
    );
    assert.deepEqual(
      res.results.map((r) => `${r.id}:${r.status}`),
      [
        "cloudflare:completed",
        "staging:skipped",
        "github:completed",
        "check:completed",
      ],
    );
  });

  it("supports --dry-run without executing mutating scripts", () => {
    const projectDir = makeTempProject({ pm: "npm" });
    const calls = [];
    const logs = [];

    const res = runSetupStart({
      rootDir: projectDir,
      dryRun: true,
      runCommand: (args, opts) => {
        calls.push({ args, inherit: Boolean(opts?.inherit) });
        if (args[0] === "scripts/setup-cloudflare.mjs" && args[1] === "check") {
          return { status: 0, stdout: "", stderr: "" };
        }
        return { status: 1, stdout: "", stderr: "" };
      },
      log: (line) => logs.push(line),
      error: () => {},
    });

    assert.equal(res.ok, true);
    assert.deepEqual(
      calls.map((c) => c.args),
      [
        ["scripts/setup-cloudflare.mjs", "check"],
        ["scripts/setup-infra.mjs", "check"],
        ["scripts/setup-github.mjs", "check"],
      ],
    );
    assert.deepEqual(
      res.results.map((r) => `${r.id}:${r.status}`),
      [
        "cloudflare:skipped",
        "staging:dry_run",
        "github:dry_run",
        "check:dry_run",
      ],
    );
    const output = logs.join("\n");
    assert.match(output, /Already configured \(would skip\)/);
    assert.match(output, /\[dry-run\] Would run:.*setup-infra\.mjs staging/);
    assert.match(output, /\[dry-run\] Would run:.*setup-github\.mjs/);
    assert.match(output, /3 step\(s\) would run, 1 step\(s\) would be skipped/);
  });

  it("supports --force to re-run all steps even when already configured", () => {
    const projectDir = makeTempProject({ pm: "bun" });
    const calls = [];

    const res = runSetupStart({
      rootDir: projectDir,
      force: true,
      runCommand: (args, opts) => {
        calls.push({ args, inherit: Boolean(opts?.inherit) });
        return { status: 0, stdout: "", stderr: "" };
      },
      log: () => {},
      error: () => {},
    });

    assert.equal(res.ok, true);
    assert.deepEqual(
      calls.map((c) => c.args),
      [
        ["scripts/setup-cloudflare.mjs"],
        ["scripts/setup-infra.mjs", "staging"],
        ["scripts/setup-github.mjs"],
        ["scripts/setup-infra.mjs", "check"],
      ],
    );
    assert.ok(calls.every((c) => c.inherit === true));
    assert.ok(res.results.every((r) => r.status === "completed"));
  });

  it("stops on step failure with re-run guidance", () => {
    const projectDir = makeTempProject({ pm: "bun" });
    const calls = [];
    const errors = [];

    const res = runSetupStart({
      rootDir: projectDir,
      runCommand: (args) => {
        calls.push(args);
        if (args[0] === "scripts/setup-cloudflare.mjs" && args[1] === "check") {
          return { status: 0, stdout: "", stderr: "" };
        }
        if (args[0] === "scripts/setup-infra.mjs" && args[1] === "check") {
          return { status: 1, stdout: "", stderr: "" };
        }
        if (args[0] === "scripts/setup-infra.mjs" && args[1] === "staging") {
          return { status: 1, stdout: "", stderr: "" };
        }
        return { status: 0, stdout: "", stderr: "" };
      },
      log: () => {},
      error: (line) => errors.push(line),
    });

    assert.equal(res.ok, false);
    assert.deepEqual(calls, [
      ["scripts/setup-cloudflare.mjs", "check"],
      ["scripts/setup-infra.mjs", "check"],
      ["scripts/setup-infra.mjs", "staging"],
    ]);
    assert.match(
      errors.join("\n"),
      /Step 2\/4 \(setup:staging\) failed \(exit 1\)/,
    );
    assert.match(errors.join("\n"), /bun run setup:start/);
  });
});
