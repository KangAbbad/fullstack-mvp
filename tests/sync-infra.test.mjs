import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, describe, it } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");
const CLI_PATH = join(ROOT, "bin", "cli.mjs");
const TEMPLATE_DIR = join(ROOT, "template");
const tempDirs = [];

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function createFixtureProject(name, { pm = "pnpm" } = {}) {
  const work = makeTempDir(`sync-infra-${pm}-`);
  const projectDir = join(work, name);
  mkdirSync(join(projectDir, "apps", "web", "src"), { recursive: true });
  mkdirSync(join(projectDir, "apps", "api", "src"), { recursive: true });
  mkdirSync(join(projectDir, "packages", "shared", "src"), { recursive: true });
  mkdirSync(join(projectDir, "scripts"), { recursive: true });
  mkdirSync(join(projectDir, ".github", "workflows"), { recursive: true });

  const pkg = {
    name,
    private: true,
    scripts: {
      dev:
        pm === "pnpm"
          ? `pnpm -r --parallel --filter '@${name}/web' --filter '@${name}/api' dev`
          : pm === "npm"
            ? `concurrently -n web,api "npm run dev -w @${name}/web" "npm run dev -w @${name}/api"`
            : `bun run --parallel --filter '@${name}/web' --filter '@${name}/api' dev`,
    },
  };
  if (pm === "bun") pkg.packageManager = "bun@1.4.2";
  writeFileSync(
    join(projectDir, "package.json"),
    `${JSON.stringify(pkg, null, 2)}\n`,
    "utf8",
  );
  if (pm === "pnpm") {
    writeFileSync(
      join(projectDir, "pnpm-workspace.yaml"),
      "packages:\n  - 'apps/*'\n  - 'packages/*'\n",
      "utf8",
    );
  } else if (pm === "npm") {
    writeFileSync(join(projectDir, "package-lock.json"), "{}\n", "utf8");
  }

  // Domain files that sync-infra must never touch
  const webSentinel = `export const APP_TITLE = '${name} custom web code'\n`;
  const apiSentinel = `export const API_ROUTE = '/custom-${name}'\n`;
  const sharedSentinel = `export const SHARED_FLAG = '${name}'\n`;
  writeFileSync(
    join(projectDir, "apps", "web", "src", "custom.ts"),
    webSentinel,
    "utf8",
  );
  writeFileSync(
    join(projectDir, "apps", "api", "src", "custom.ts"),
    apiSentinel,
    "utf8",
  );
  writeFileSync(
    join(projectDir, "packages", "shared", "src", "custom.ts"),
    sharedSentinel,
    "utf8",
  );

  // Outdated infra file to trigger update
  writeFileSync(
    join(projectDir, "scripts", "setup-infra.mjs"),
    "// outdated setup-infra\n",
    "utf8",
  );
  writeFileSync(
    join(projectDir, ".github", "workflows", "ci.yml"),
    "name: Old CI\n",
    "utf8",
  );

  // Custom workflow marked with fullstack-mvp:keep must be preserved
  const keepWorkflow = `# fullstack-mvp:keep\nname: Custom Deploy\non: workflow_dispatch\n`;
  writeFileSync(
    join(projectDir, ".github", "workflows", "deploy.yml"),
    keepWorkflow,
    "utf8",
  );

  return {
    projectDir,
    sentinels: {
      web: {
        path: join(projectDir, "apps", "web", "src", "custom.ts"),
        content: webSentinel,
      },
      api: {
        path: join(projectDir, "apps", "api", "src", "custom.ts"),
        content: apiSentinel,
      },
      shared: {
        path: join(projectDir, "packages", "shared", "src", "custom.ts"),
        content: sharedSentinel,
      },
      keep: {
        path: join(projectDir, ".github", "workflows", "deploy.yml"),
        content: keepWorkflow,
      },
      pkg: {
        path: join(projectDir, "package.json"),
        content: readFileSync(join(projectDir, "package.json"), "utf8"),
      },
    },
  };
}

function assertAllActionUsesPinned(content, fileLabel) {
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:-\s+)?uses:\s*(\S+)/);
    if (!match) continue;
    const ref = match[1];
    if (ref.startsWith("./")) continue;
    assert.match(
      ref,
      /@[0-9a-f]{40}$/,
      `Expected 40-char SHA in ${fileLabel}, got: ${ref}`,
    );
    assert.doesNotMatch(
      ref,
      /@v\d+/,
      `Found unpinned @vN tag in ${fileLabel}: ${ref}`,
    );
  }
}

describe("bin/cli.mjs sync-infra", () => {
  after(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("previews updates in --dry-run mode without modifying any files", () => {
    const { projectDir, sentinels } = createFixtureProject("acme-laundry", {
      pm: "pnpm",
    });

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, "sync-infra", projectDir, "--dry-run"],
      {
        cwd: ROOT,
        encoding: "utf8",
      },
    );

    assert.equal(
      res.status,
      0,
      `sync-infra --dry-run exited ${res.status}:\n${res.stdout}\n${res.stderr}`,
    );
    assert.match(res.stdout, /slug: acme-laundry, pm: pnpm, dry-run/);
    assert.match(res.stdout, /update\s+scripts\/setup-infra\.mjs/);
    assert.match(res.stdout, /create\s+scripts\/setup-start\.mjs/);
    assert.match(res.stdout, /create\s+\.github\/dependabot\.yml/);
    assert.match(
      res.stdout,
      /create\s+\.github\/actions\/setup-toolchain\/action\.yml/,
    );
    assert.match(res.stdout, /update\s+\.github\/workflows\/ci\.yml/);
    assert.match(res.stdout, /create\s+\.github\/workflows\/security\.yml/);
    assert.match(res.stdout, /create\s+\.github\/workflows\/e2e\.yml/);
    assert.match(
      res.stdout,
      /skip\s+\.github\/workflows\/deploy\.yml \(fullstack-mvp:keep\)/,
    );
    assert.match(res.stdout, /dry-run — no files written/);

    // Outdated files remain untouched and missing files were not created
    assert.equal(
      readFileSync(join(projectDir, "scripts", "setup-infra.mjs"), "utf8"),
      "// outdated setup-infra\n",
    );
    assert.equal(
      readFileSync(join(projectDir, ".github", "workflows", "ci.yml"), "utf8"),
      "name: Old CI\n",
    );
    assert.equal(
      existsSync(join(projectDir, ".githooks", "pre-commit")),
      false,
    );
    assert.equal(
      existsSync(join(projectDir, "scripts", "setup-start.mjs")),
      false,
    );
    assert.equal(
      existsSync(join(projectDir, ".github", "dependabot.yml")),
      false,
    );
    assert.equal(
      existsSync(
        join(projectDir, ".github", "actions", "setup-toolchain", "action.yml"),
      ),
      false,
    );
    for (const item of Object.values(sentinels)) {
      assert.equal(readFileSync(item.path, "utf8"), item.content);
    }
  });

  it("updates infra files in live mode, preserves slug + pnpm, keeps apps/ and packages/ untouched, and is idempotent", () => {
    const { projectDir, sentinels } = createFixtureProject("acme-laundry", {
      pm: "pnpm",
    });

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, "sync-infra", projectDir],
      {
        cwd: ROOT,
        encoding: "utf8",
      },
    );

    assert.equal(
      res.status,
      0,
      `sync-infra exited ${res.status}:\n${res.stdout}\n${res.stderr}`,
    );
    assert.match(res.stdout, /slug: acme-laundry, pm: pnpm\)/);
    assert.match(res.stdout, /Sync complete:/);

    // Domain code, package.json, and kept workflow remain untouched
    for (const item of Object.values(sentinels)) {
      assert.equal(readFileSync(item.path, "utf8"), item.content);
    }

    // Updated infra scripts preserve slug and have zero leftover starter placeholders
    const setupInfra = readFileSync(
      join(projectDir, "scripts", "setup-infra.mjs"),
      "utf8",
    );
    assert.notEqual(setupInfra, "// outdated setup-infra\n");
    assert.doesNotMatch(
      setupInfra,
      /starter-app|starter_app|__PROJECT_NAME__|@starter\//,
    );
    assert.ok(
      setupInfra.includes("acme-laundry"),
      "setup-infra.mjs should use target slug",
    );

    // setup-start.mjs is distributed by sync-infra with zero starter placeholders
    const setupStartPath = join(projectDir, "scripts", "setup-start.mjs");
    assert.ok(
      existsSync(setupStartPath),
      "scripts/setup-start.mjs must be created",
    );
    const setupStart = readFileSync(setupStartPath, "utf8");
    assert.equal(
      setupStart,
      readFileSync(join(TEMPLATE_DIR, "scripts", "setup-start.mjs"), "utf8"),
    );
    assert.doesNotMatch(
      setupStart,
      /starter-app|starter_app|__PROJECT_NAME__|@starter\//,
    );

    // .githooks/pre-commit is created and executable
    const preCommitPath = join(projectDir, ".githooks", "pre-commit");
    assert.ok(
      existsSync(preCommitPath),
      ".githooks/pre-commit must be created",
    );
    assert.notEqual(
      statSync(preCommitPath).mode & 0o111,
      0,
      ".githooks/pre-commit must be executable",
    );

    // .github/dependabot.yml and .github/actions/setup-toolchain/action.yml are synced
    const dependabotPath = join(projectDir, ".github", "dependabot.yml");
    assert.ok(
      existsSync(dependabotPath),
      ".github/dependabot.yml must be created",
    );
    assert.equal(
      readFileSync(dependabotPath, "utf8"),
      readFileSync(join(TEMPLATE_DIR, ".github", "dependabot.yml"), "utf8"),
    );

    const actionPath = join(
      projectDir,
      ".github",
      "actions",
      "setup-toolchain",
      "action.yml",
    );
    assert.ok(
      existsSync(actionPath),
      ".github/actions/setup-toolchain/action.yml must be created",
    );
    const actionYml = readFileSync(actionPath, "utf8");
    assert.match(
      actionYml,
      /uses:\s*pnpm\/action-setup@[0-9a-f]{40}\s+#\s*v4\.\d+\.\d+/,
    );
    assert.match(actionYml, /cache:\s*pnpm/);
    assert.match(actionYml, /pnpm install --frozen-lockfile/);
    assert.doesNotMatch(actionYml, /\bbunx?\b|setup-bun|actions\/cache/);
    assertAllActionUsesPinned(
      actionYml,
      ".github/actions/setup-toolchain/action.yml",
    );

    // .github/workflows/*.yml (non-kept) are rewritten for pnpm with zero bun/bunx/setup-bun
    const ciYml = readFileSync(
      join(projectDir, ".github", "workflows", "ci.yml"),
      "utf8",
    );
    assert.match(ciYml, /uses:\s*\.\/\.github\/actions\/setup-toolchain/);
    assert.match(ciYml, /pnpm run lint/);
    assert.doesNotMatch(ciYml, /\bbunx?\b|setup-bun/);
    assert.ok(ciYml.includes("@acme-laundry/") || !ciYml.includes("@starter/"));

    const securityYml = readFileSync(
      join(projectDir, ".github", "workflows", "security.yml"),
      "utf8",
    );
    assertAllActionUsesPinned(securityYml, ".github/workflows/security.yml");

    const e2eYml = readFileSync(
      join(projectDir, ".github", "workflows", "e2e.yml"),
      "utf8",
    );
    assert.match(e2eYml, /pnpm exec playwright install/);
    assert.match(e2eYml, /pnpm run test:e2e/);

    // Every template workflow (except kept deploy.yml) exists and has zero bun leftovers
    const templateWorkflows = readdirSync(
      join(TEMPLATE_DIR, ".github", "workflows"),
    ).filter((f) => f.endsWith(".yml"));
    for (const wf of templateWorkflows) {
      const wfPath = join(projectDir, ".github", "workflows", wf);
      assert.ok(existsSync(wfPath), `Expected synced workflow ${wf}`);
      if (wf !== "deploy.yml") {
        const content = readFileSync(wfPath, "utf8");
        assert.doesNotMatch(
          content,
          /\bbunx?\b|setup-bun/,
          `Workflow ${wf} must not contain bun commands under pnpm`,
        );
        assertAllActionUsesPinned(content, `.github/workflows/${wf}`);
      }
    }

    // Re-running sync-infra is idempotent (0 created, 0 updated)
    const rerun = spawnSync(
      process.execPath,
      [CLI_PATH, "sync-infra", projectDir],
      {
        cwd: ROOT,
        encoding: "utf8",
      },
    );
    assert.equal(rerun.status, 0, rerun.stderr);
    assert.match(rerun.stdout, /0 created, 0 updated/);
  });

  it("preserves npm package manager across synced workflows", () => {
    const { projectDir, sentinels } = createFixtureProject("beta-portal", {
      pm: "npm",
    });
    // Remove deploy.yml keep marker so deploy.yml is also synced and checked for npm rewrite
    writeFileSync(
      join(projectDir, ".github", "workflows", "deploy.yml"),
      "name: Old Deploy\n",
      "utf8",
    );

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, "sync-infra", projectDir],
      {
        cwd: ROOT,
        encoding: "utf8",
      },
    );
    assert.equal(
      res.status,
      0,
      `sync-infra npm exited ${res.status}:\n${res.stdout}\n${res.stderr}`,
    );
    assert.match(res.stdout, /slug: beta-portal, pm: npm\)/);

    assert.ok(
      existsSync(join(projectDir, ".github", "dependabot.yml")),
      ".github/dependabot.yml must be created",
    );

    const actionPath = join(
      projectDir,
      ".github",
      "actions",
      "setup-toolchain",
      "action.yml",
    );
    assert.ok(
      existsSync(actionPath),
      ".github/actions/setup-toolchain/action.yml must be created",
    );
    const actionYml = readFileSync(actionPath, "utf8");
    assert.match(actionYml, /cache:\s*npm/);
    assert.match(actionYml, /npm ci/);
    assert.doesNotMatch(
      actionYml,
      /\bbunx?\b|setup-bun|actions\/cache|pnpm\/action-setup/,
    );
    assertAllActionUsesPinned(
      actionYml,
      ".github/actions/setup-toolchain/action.yml",
    );

    const ciYml = readFileSync(
      join(projectDir, ".github", "workflows", "ci.yml"),
      "utf8",
    );
    assert.match(ciYml, /uses:\s*\.\/\.github\/actions\/setup-toolchain/);
    assert.match(ciYml, /npm run lint/);
    assert.match(ciYml, /npx drizzle-kit check/);
    assert.doesNotMatch(ciYml, /\bbunx?\b|setup-bun/);
    assertAllActionUsesPinned(ciYml, ".github/workflows/ci.yml");

    const deployYml = readFileSync(
      join(projectDir, ".github", "workflows", "deploy.yml"),
      "utf8",
    );
    assert.match(deployYml, /npx wrangler/);
    assert.doesNotMatch(deployYml, /\bbunx?\b|setup-bun/);
    assertAllActionUsesPinned(deployYml, ".github/workflows/deploy.yml");

    assert.ok(
      existsSync(join(projectDir, ".github", "workflows", "security.yml")),
    );
    const e2eYml = readFileSync(
      join(projectDir, ".github", "workflows", "e2e.yml"),
      "utf8",
    );
    assert.match(e2eYml, /npx playwright install/);
    assert.match(e2eYml, /npm run test:e2e/);
    assert.doesNotMatch(e2eYml, /\bbunx?\b|setup-bun/);

    assert.equal(
      readFileSync(sentinels.web.path, "utf8"),
      sentinels.web.content,
    );
    assert.equal(
      readFileSync(sentinels.api.path, "utf8"),
      sentinels.api.content,
    );
    assert.equal(
      readFileSync(sentinels.shared.path, "utf8"),
      sentinels.shared.content,
    );
  });

  it("exits 1 when target directory has no package.json or an unknown flag is passed", () => {
    const emptyDir = makeTempDir("sync-infra-empty-");
    const noPkg = spawnSync(
      process.execPath,
      [CLI_PATH, "sync-infra", emptyDir],
      {
        cwd: ROOT,
        encoding: "utf8",
      },
    );
    assert.equal(noPkg.status, 1);
    assert.match(noPkg.stderr, /does not contain a package\.json/);

    const badFlag = spawnSync(
      process.execPath,
      [CLI_PATH, "sync-infra", emptyDir, "--bogus"],
      {
        cwd: ROOT,
        encoding: "utf8",
      },
    );
    assert.equal(badFlag.status, 1);
    assert.match(badFlag.stderr, /Unknown option "--bogus"/);
  });
});
