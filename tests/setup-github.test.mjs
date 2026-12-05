import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";

import {
  buildBranchProtectionRulesetPayload,
  buildNoDeleteRulesetPayload,
  buildRepositorySettingsPayload,
  buildSshHostAlias,
  buildSshKeyPath,
  buildSshRemoteUrl,
  classifyRulesetApiError,
  DEFAULT_NO_DELETE_RULESET_NAME,
  DEFAULT_RULESET_NAME,
  detectCiCheckContexts,
  ensureInitialBranches,
  FULL_ACCESS_SCOPES,
  getMissingScopes,
  inspectGithubSetupState,
  parseGhAuthStatus,
  parseGitRemoteRepo,
  resolveActiveAccountGitEmail,
  resolveLocalGitIdentityDefaults,
  upsertSshConfigBlock,
  withCanonicalTty,
} from "../template/scripts/setup-github.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const SCRIPT_PATH = join(ROOT, "template", "scripts", "setup-github.mjs");

const SAMPLE_MULTI_ACCOUNT_STATUS = `github.com
  ✓ Logged in to github.com account alice-dev (keyring)
  - Active account: false
  - Git operations protocol: https
  - Token scopes: 'gist', 'read:org', 'repo'

  ✓ Logged in to github.com account bob-work (keyring)
  - Active account: true
  - Git operations protocol: ssh
  - Token scopes: 'admin:public_key', 'delete_repo', 'gist', 'project', 'read:org', 'repo', 'workflow'
`;

describe("template/scripts/setup-github.mjs", () => {
  it("passes Node.js syntax check", () => {
    const res = spawnSync(process.execPath, ["--check", SCRIPT_PATH], {
      encoding: "utf8",
    });
    assert.equal(res.status, 0, res.stderr);
  });

  it("parses multi-account gh auth status output accurately", () => {
    const accounts = parseGhAuthStatus(SAMPLE_MULTI_ACCOUNT_STATUS);
    assert.equal(accounts.length, 2);

    assert.equal(accounts[0].username, "alice-dev");
    assert.equal(accounts[0].active, false);
    assert.equal(accounts[0].protocol, "https");
    assert.deepEqual(accounts[0].scopes, ["gist", "read:org", "repo"]);

    assert.equal(accounts[1].username, "bob-work");
    assert.equal(accounts[1].active, true);
    assert.equal(accounts[1].protocol, "ssh");
    assert.deepEqual(getMissingScopes(accounts[1].scopes), []);
  });

  it("detects missing full-access scopes", () => {
    const missing = getMissingScopes(["repo", "read:org"], FULL_ACCESS_SCOPES);
    assert.deepEqual(missing, [
      "workflow",
      "gist",
      "project",
      "admin:public_key",
      "delete_repo",
    ]);
  });

  it("builds default and multi-account SSH host aliases and key paths", () => {
    assert.equal(buildSshHostAlias("Bob.Work", false), "github.com");
    assert.equal(buildSshHostAlias("Bob.Work", true), "github.com-bob-work");

    assert.equal(
      buildSshKeyPath("/Users/demo", "Bob.Work", false),
      "/Users/demo/.ssh/id_ed25519",
    );
    assert.equal(
      buildSshKeyPath("/Users/demo", "Bob.Work", true),
      "/Users/demo/.ssh/id_ed25519_bob-work",
    );
  });

  it("upserts SSH config blocks idempotently without clobbering existing hosts", () => {
    const initial = [
      "Host work-bastion",
      "  HostName 10.0.0.5",
      "  User ubuntu",
      "",
    ].join("\n");

    const first = upsertSshConfigBlock(initial, {
      hostAlias: "github.com-bob-work",
      identityFile: "/Users/demo/.ssh/id_ed25519_bob-work",
      isMac: true,
    });

    assert.match(first, /Host work-bastion/);
    assert.match(first, /# >>> setup-github:github\.com-bob-work/);
    assert.match(first, /Host github\.com-bob-work/);
    assert.match(first, /UseKeychain yes/);

    // Re-running upsert replaces the same block instead of duplicating it
    const second = upsertSshConfigBlock(first, {
      hostAlias: "github.com-bob-work",
      identityFile: "/Users/demo/.ssh/id_ed25519_bob-work-v2",
      isMac: false,
    });

    const matches = second.match(/Host github\.com-bob-work/g) || [];
    assert.equal(matches.length, 1);
    assert.match(second, /id_ed25519_bob-work-v2/);
    assert.doesNotMatch(second, /UseKeychain yes/);
  });

  it("parses SSH, aliased SSH, and HTTPS GitHub remote URLs", () => {
    assert.deepEqual(
      parseGitRemoteRepo("git@github.com:KangAbbad/demo-app.git"),
      {
        hostAlias: "github.com",
        owner: "KangAbbad",
        repo: "demo-app",
        protocol: "ssh",
      },
    );
    assert.deepEqual(
      parseGitRemoteRepo("git@github.com-bob-work:bob-work/demo-app.git"),
      {
        hostAlias: "github.com-bob-work",
        owner: "bob-work",
        repo: "demo-app",
        protocol: "ssh",
      },
    );
    assert.deepEqual(
      parseGitRemoteRepo("https://github.com/KangAbbad/demo-app.git"),
      {
        hostAlias: "github.com",
        owner: "KangAbbad",
        repo: "demo-app",
        protocol: "https",
      },
    );
    assert.equal(
      buildSshRemoteUrl({
        hostAlias: "github.com-bob-work",
        owner: "bob-work",
        repo: "demo-app",
      }),
      "git@github.com-bob-work:bob-work/demo-app.git",
    );
  });

  it("inspectGithubSetupState reports ok, missing scopes, and owner mismatch warnings", () => {
    const allOk = inspectGithubSetupState({
      ghStatusOutput: SAMPLE_MULTI_ACCOUNT_STATUS,
      remoteUrl: "git@github.com-bob-work:bob-work/my-app.git",
    });
    assert.ok(allOk.every((item) => item.status === "ok"));

    const limitedStatus = `github.com
  ✓ Logged in to github.com account alice-dev (keyring)
  - Active account: true
  - Git operations protocol: ssh
  - Token scopes: 'repo'
`;
    const warned = inspectGithubSetupState({
      ghStatusOutput: limitedStatus,
      remoteUrl: "https://github.com/other-owner/my-app.git",
    });
    assert.equal(warned.find((i) => i.area === "gh scopes")?.status, "warn");
    assert.equal(warned.find((i) => i.area === "git origin")?.status, "warn");
    assert.equal(
      warned.find((i) => i.area === "account/owner match")?.status,
      "warn",
    );
  });

  it("detectCiCheckContexts extracts job names under jobs: and ignores workflow/step names", () => {
    const sampleCi = `name: CI

on:
  pull_request:

jobs:
  check:
    name: lint, typecheck, test, build
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v6
`;
    assert.deepEqual(detectCiCheckContexts(sampleCi), [
      "lint, typecheck, test, build",
    ]);
    assert.deepEqual(detectCiCheckContexts(""), []);
  });

  it("buildBranchProtectionRulesetPayload configures owner bypass, PR rules, and CI checks", () => {
    const withChecks = buildBranchProtectionRulesetPayload({
      ciCheckContexts: ["lint, typecheck, test, build"],
    });
    assert.equal(withChecks.name, DEFAULT_RULESET_NAME);
    assert.equal(withChecks.target, "branch");
    assert.equal(withChecks.enforcement, "active");
    assert.deepEqual(withChecks.conditions.ref_name.include, [
      "refs/heads/main",
      "refs/heads/staging",
    ]);
    assert.deepEqual(withChecks.bypass_actors, [
      { actor_id: 5, actor_type: "RepositoryRole", bypass_mode: "always" },
    ]);
    assert.ok(withChecks.rules.some((r) => r.type === "deletion"));
    assert.ok(withChecks.rules.some((r) => r.type === "non_fast_forward"));
    const prRule = withChecks.rules.find((r) => r.type === "pull_request");
    assert.equal(prRule?.parameters.required_approving_review_count, 0);
    assert.equal(prRule?.parameters.dismiss_stale_reviews_on_push, true);
    assert.equal(prRule?.parameters.required_review_thread_resolution, true);
    const checksRule = withChecks.rules.find(
      (r) => r.type === "required_status_checks",
    );
    assert.deepEqual(checksRule?.parameters.required_status_checks, [
      { context: "lint, typecheck, test, build" },
    ]);

    const withoutChecks = buildBranchProtectionRulesetPayload();
    assert.equal(
      withoutChecks.rules.some((r) => r.type === "required_status_checks"),
      false,
    );
  });

  it("buildRepositorySettingsPayload enables delete_branch_on_merge", () => {
    assert.deepEqual(buildRepositorySettingsPayload(), {
      delete_branch_on_merge: true,
    });
  });

  it("buildNoDeleteRulesetPayload forbids deleting main & staging with zero bypass actors", () => {
    const ruleset = buildNoDeleteRulesetPayload();
    assert.equal(ruleset.name, DEFAULT_NO_DELETE_RULESET_NAME);
    assert.equal(ruleset.target, "branch");
    assert.equal(ruleset.enforcement, "active");
    assert.deepEqual(ruleset.conditions.ref_name.include, [
      "refs/heads/main",
      "refs/heads/staging",
    ]);
    assert.deepEqual(ruleset.bypass_actors, []);
    assert.deepEqual(ruleset.rules, [{ type: "deletion" }]);
  });

  it("classifyRulesetApiError distinguishes plan restrictions from generic API errors", () => {
    assert.equal(
      classifyRulesetApiError(
        "gh: Upgrade to GitHub Pro or make this repository public to enable this feature (HTTP 403)",
      ),
      "plan_restricted",
    );
    assert.equal(
      classifyRulesetApiError("HTTP 422: Validation Failed"),
      "api_error",
    );
  });

  it("withCanonicalTty restores canonical mode so interactive child prompts accept Enter (Node & Bun)", (t) => {
    const pyCheck = spawnSync("python3", ["--version"], { encoding: "utf8" });
    if (pyCheck.status !== 0) {
      t.skip("python3 is required for PTY regression test");
      return;
    }

    const scriptUrl = new URL(
      "../template/scripts/setup-github.mjs",
      import.meta.url,
    ).href;
    const ptyRunner = `
import json, os, pty, select, subprocess, sys, time
runtime, script_url = sys.argv[1], sys.argv[2]
js = f"""import readline from "node:readline";
import {{ spawnSync }} from "node:child_process";
import {{ withCanonicalTty }} from {json.dumps(script_url)};
const rl = readline.createInterface({{ input: process.stdin, output: process.stdout }});
const ask = (q) => new Promise((r) => rl.question(q, r));
const a = await ask("First: ");
const child = withCanonicalTty(rl, () =>
  spawnSync("sh", ["-c", 'printf "Press Enter: "; IFS= read -r line; printf "CHILD_GOT=%s\\\\n" "$line"'], {{ stdio: "inherit" }})
);
const b = await ask("Second: ");
rl.close();
console.log("RESULT=" + JSON.stringify({{ a, status: child.status, b }}));
"""
def wait_for(master, needle, timeout=3.0):
    buf = b""
    end = time.time() + timeout
    while time.time() < end:
        r, _, _ = select.select([master], [], [], 0.05)
        if r:
            try:
                chunk = os.read(master, 4096)
                if not chunk: break
                buf += chunk
                if needle in buf: return buf
            except (OSError, BlockingIOError):
                break
    return buf

env = {**os.environ, "TERM": "xterm-256color"}
master, slave = pty.openpty()
os.set_blocking(master, False)
proc = subprocess.Popen([runtime, "--input-type=module", "-e", js], stdin=slave, stdout=slave, stderr=slave, env=env, close_fds=True)
os.close(slave)
out = b""
out += wait_for(master, b"First: ")
os.write(master, b"y\\r")
out += wait_for(master, b"Press Enter: ")
os.write(master, b"ok\\r")
out += wait_for(master, b"Second: ")
os.write(master, b"done\\r")
out += wait_for(master, b"RESULT=")
time.sleep(0.1)
try:
    while True:
        chunk = os.read(master, 4096)
        if not chunk: break
        out += chunk
except (OSError, BlockingIOError):
    pass
try:
    rc = proc.wait(timeout=2)
except subprocess.TimeoutExpired:
    proc.kill()
    rc = -9
os.close(master)
print(json.dumps({"rc": rc, "out": out.decode("utf-8", "replace")}))
`;

    const runtimes = [process.execPath];
    const bunCheck = spawnSync("bun", ["--version"], { encoding: "utf8" });
    if (bunCheck.status === 0) runtimes.push("bun");

    for (const runtime of runtimes) {
      const res = spawnSync("python3", ["-c", ptyRunner, runtime, scriptUrl], {
        encoding: "utf8",
      });
      assert.equal(
        res.status,
        0,
        `${runtime} PTY runner failed: ${res.stderr}`,
      );
      const payload = JSON.parse(res.stdout);
      assert.equal(
        payload.rc,
        0,
        `${runtime} exited ${payload.rc}:\n${payload.out}`,
      );
      assert.match(
        payload.out,
        /CHILD_GOT=ok/,
        `${runtime} child did not receive canonical line`,
      );
      const [, resultLine = ""] = payload.out.split("RESULT=");
      assert.deepEqual(JSON.parse(resultLine.trim()), {
        a: "y",
        status: 0,
        b: "done",
      });
    }
  });

  it("resolves active account email from user/emails, user id+login, and noreply fallback", () => {
    const fromPrimary = resolveActiveAccountGitEmail(
      "babehwash-laundry",
      (_cmd, args) => {
        if (args[1] === "user/emails") {
          return {
            status: 0,
            stdout: JSON.stringify([
              { email: "alt@example.com", primary: false, verified: true },
              { email: "owner@babehwash.id", primary: true, verified: true },
            ]),
          };
        }
        return { status: 1, stdout: "" };
      },
    );
    assert.equal(fromPrimary, "owner@babehwash.id");

    const fromUserId = resolveActiveAccountGitEmail(
      "babehwash-laundry",
      (_cmd, args) => {
        if (args[1] === "user/emails") return { status: 1, stdout: "" };
        if (args[1] === "user") {
          return {
            status: 0,
            stdout: JSON.stringify({ id: 987654, login: "babehwash-laundry" }),
          };
        }
        return { status: 1, stdout: "" };
      },
    );
    assert.equal(
      fromUserId,
      "987654+babehwash-laundry@users.noreply.github.com",
    );

    const fallback = resolveActiveAccountGitEmail("babehwash-laundry", () => ({
      status: 1,
      stdout: "",
    }));
    assert.equal(fallback, "babehwash-laundry@users.noreply.github.com");
  });

  it("defaults repo-local identity to activeAccount and prompts yes when missing or mismatched", () => {
    assert.deepEqual(
      resolveLocalGitIdentityDefaults({
        localName: "",
        localEmail: "",
        activeUsername: "babehwash-laundry",
        activeEmail: "owner@babehwash.id",
      }),
      {
        defaultName: "babehwash-laundry",
        defaultEmail: "owner@babehwash.id",
        shouldPromptDefault: true,
      },
    );

    assert.deepEqual(
      resolveLocalGitIdentityDefaults({
        localName: "babehwash-laundry",
        localEmail: "owner@babehwash.id",
        activeUsername: "babehwash-laundry",
        activeEmail: "",
      }),
      {
        defaultName: "babehwash-laundry",
        defaultEmail: "owner@babehwash.id",
        shouldPromptDefault: false,
      },
    );

    assert.deepEqual(
      resolveLocalGitIdentityDefaults({
        localName: "KangAbbad",
        localEmail: "naufalabbad9@gmail.com",
        activeUsername: "babehwash-laundry",
        activeEmail: "",
      }),
      {
        defaultName: "KangAbbad",
        defaultEmail: "naufalabbad9@gmail.com",
        shouldPromptDefault: true,
      },
    );
  });

  it("defaults required approvals to 0 and honors explicit team approvals", () => {
    const solo = buildBranchProtectionRulesetPayload();
    const team = buildBranchProtectionRulesetPayload({ requiredApprovals: 2 });
    const count = (payload) =>
      payload.rules.find((r) => r.type === "pull_request").parameters
        .required_approving_review_count;
    assert.equal(count(solo), 0);
    assert.equal(count(team), 2);
    assert.ok(solo.rules.some((r) => r.type === "deletion"));
  });

  it("ensureInitialBranches creates and pushes missing main + staging branches", () => {
    const calls = [];
    const run = (cmd, args) => {
      calls.push(args.join(" "));
      if (args[0] === "show-ref") return { status: 1 };
      if (args[0] === "ls-remote") return { status: 2 };
      return { status: 0, stdout: "", stderr: "" };
    };
    const result = ensureInitialBranches("/tmp/x", run, () => {});
    assert.deepEqual(result.created, ["main", "staging"]);
    assert.deepEqual(result.pushed, ["main", "staging"]);
    assert.ok(calls.includes("push -u origin staging:staging"));
    assert.ok(!calls.some((c) => c.includes("--force")));
  });

  it("ensureInitialBranches skips cleanly when the repo has no commits", () => {
    const run = () => ({ status: 1, stdout: "", stderr: "" });
    const result = ensureInitialBranches("/tmp/x", run, () => {});
    assert.equal(result.skipped, true);
  });

  it("never calls gh auth switch and defaults the origin prompt to 1", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(SCRIPT_PATH, "utf8");
    assert.ok(
      !/'auth',\s*'switch'|auth switch['"]/.test(src.replace(/\/\/.*$/gm, "")),
    );
    assert.match(src, /Skip\]',\s*'1',/);
  });
});
