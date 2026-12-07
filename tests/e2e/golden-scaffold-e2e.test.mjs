import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { after, describe, it } from "node:test";

const ROOT = resolve(import.meta.dirname, "..", "..");
const CLI_PATH = join(ROOT, "bin", "cli.mjs");

function buildChildEnv(extra = {}) {
  const pathPrefix = [join(homedir(), ".bun", "bin"), "/opt/homebrew/bin"].join(
    delimiter,
  );
  const currentPath = process.env.PATH || "";
  return {
    ...process.env,
    ...extra,
    PATH: currentPath ? `${pathPrefix}${delimiter}${currentPath}` : pathPrefix,
  };
}

function runCommand(command, args, { cwd, env } = {}) {
  const res = spawnSync(command, args, {
    cwd,
    env: buildChildEnv(env),
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  assert.ifError(res.error);
  assert.equal(
    res.status,
    0,
    `${command} ${args.join(" ")} exited with ${res.status}:\n${res.stdout}\n${res.stderr}`,
  );
  return res;
}

describe("golden-path scaffold E2E verification", () => {
  let tempRoot;

  after(() => {
    if (tempRoot) {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it(
    "scaffolds a bun/id/saas project, installs deps, passes all quality gates, and needs 0 sync-infra updates",
    { timeout: 180_000 },
    () => {
      tempRoot = mkdtempSync(join(tmpdir(), "fms-golden-"));
      const targetDir = join(tempRoot, "demo-laundry");

      runCommand(
        process.execPath,
        [
          CLI_PATH,
          targetDir,
          "--pm",
          "bun",
          "--locale",
          "id",
          "--type",
          "saas",
          "--yes",
          "--no-global-mcp",
        ],
        {
          cwd: ROOT,
          env: { STARTER_SKIP_PLUGINS: "1" },
        },
      );

      const gitStatus = runCommand("git", ["status", "--porcelain"], {
        cwd: targetDir,
      });
      assert.equal(
        gitStatus.stdout.trim(),
        "",
        `Expected clean working tree, got:\n${gitStatus.stdout}`,
      );

      const gitBranch = runCommand("git", ["branch", "--show-current"], {
        cwd: targetDir,
      });
      assert.equal(gitBranch.stdout.trim(), "staging");

      const quickstartPath = join(targetDir, "docs", "QUICKSTART.md");
      assert.equal(
        existsSync(quickstartPath),
        true,
        "Expected docs/QUICKSTART.md to exist",
      );
      const quickstart = readFileSync(quickstartPath, "utf8");
      assert.match(quickstart, /^# Quickstart — Demo Laundry$/m);
      assert.match(quickstart, /\bbun run setup:start\b/);
      assert.match(quickstart, /\bbun run dev\b/);
      assert.match(quickstart, /\bfullstack-mvp sync-mcp\b/);

      const setupStartPath = join(targetDir, "scripts", "setup-start.mjs");
      assert.equal(
        existsSync(setupStartPath),
        true,
        "Expected scripts/setup-start.mjs to exist",
      );

      const pkgPath = join(targetDir, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      assert.equal(pkg.name, "demo-laundry");
      assert.equal(
        pkg.scripts?.["setup:start"],
        "node scripts/setup-start.mjs",
      );

      const setupStartHelp = runCommand(
        "bun",
        ["run", "setup:start", "--", "--help"],
        {
          cwd: targetDir,
        },
      );
      assert.match(
        setupStartHelp.stdout,
        /Usage: node scripts\/setup-start\.mjs \[--dry-run\] \[--force\]/,
      );

      const placeholderRe =
        /__PROJECT_NAME__|\*\*PROJECT_NAME\*\*|__PACKAGE_MANAGER__|starter-app|starter_app|@starter\//;
      for (const relPath of [
        "docs/QUICKSTART.md",
        "docs/ENVIRONMENT_SETUP.md",
        "README.md",
        "scripts/setup-start.mjs",
        "package.json",
      ]) {
        const fullPath = join(targetDir, relPath);
        assert.equal(
          existsSync(fullPath),
          true,
          `Expected ${relPath} to exist in scaffolded project`,
        );
        const content = readFileSync(fullPath, "utf8");
        assert.doesNotMatch(
          content,
          placeholderRe,
          `Expected ${relPath} to have zero leftover template placeholders`,
        );
      }

      const qualityGates = [
        ["run", "lint:docs"],
        ["run", "format:check"],
        ["run", "lint"],
        ["run", "lint:tw"],
        ["run", "typecheck"],
        ["run", "test"],
        ["run", "build"],
      ];
      for (const args of qualityGates) {
        runCommand("bun", args, { cwd: targetDir });
      }

      const syncRes = runCommand(
        process.execPath,
        [CLI_PATH, "sync-infra", targetDir, "--dry-run"],
        { cwd: ROOT },
      );
      assert.match(syncRes.stdout, /Sync preview:\s*0 created,\s*0 updated,/);
      assert.doesNotMatch(syncRes.stdout, /^\s+(?:create|update)\s+/m);
    },
  );
});
