import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";

import {
  extractWranglerMeta,
  inspectCloudflareSetupState,
  parseWranglerAuthList,
  parseWranglerWhoami,
  sanitizeProfileName,
  withCanonicalTty,
} from "../template/scripts/setup-cloudflare.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const SCRIPT_PATH = join(ROOT, "template", "scripts", "setup-cloudflare.mjs");

const SAMPLE_AUTH_LIST_TABLE = `
 ⛅️ wrangler 4.170.0
────────────────────
▲ [WARNING] 🚧 \`wrangler auth list\` is an experimental command.

┌───────────────────┬───────────────────┐
│ Profile           │ Bound Directories │
├───────────────────┼───────────────────┤
│ babehwash-laundry │ -                 │
├───────────────────┼───────────────────┤
│ manatek           │ /tmp/manatek-app  │
└───────────────────┴───────────────────┘
`;

const SAMPLE_WHOAMI_OK = `
 ⛅️ wrangler 4.170.0
────────────────────
Getting User settings...
👋 You are logged in with an OAuth Token, associated with the email dev@example.com.
┌────────────────────┬──────────────────────────────────┐
│ Account Name       │ Account ID                       │
├────────────────────┼──────────────────────────────────┤
│ Manatek Cloud      │ 0123456789abcdef0123456789abcdef │
│ Personal Account   │ fedcba9876543210fedcba9876543210 │
└────────────────────┴──────────────────────────────────┘
`;

describe("template/scripts/setup-cloudflare.mjs", () => {
  it("passes Node.js syntax check", () => {
    const res = spawnSync(process.execPath, ["--check", SCRIPT_PATH], {
      encoding: "utf8",
    });
    assert.equal(res.status, 0, res.stderr);
  });

  it("sanitizes profile names into lowercase kebab-case", () => {
    assert.equal(sanitizeProfileName("  Manatek Prod_01! "), "manatek-prod-01");
    assert.equal(sanitizeProfileName("---"), "");
  });

  it("parses wrangler auth list table and bullet outputs", () => {
    const fromTable = parseWranglerAuthList(SAMPLE_AUTH_LIST_TABLE);
    assert.deepEqual(fromTable, [
      { name: "babehwash-laundry", active: false },
      { name: "manatek", active: true },
    ]);

    const fromBullets = parseWranglerAuthList(
      "- default\n- client-a (active)\n",
    );
    assert.deepEqual(fromBullets, [
      { name: "default", active: false },
      { name: "client-a", active: true },
    ]);

    assert.deepEqual(parseWranglerAuthList("No auth profiles found."), []);
  });

  it("parses wrangler whoami authenticated and unauthenticated outputs", () => {
    const ok = parseWranglerWhoami(SAMPLE_WHOAMI_OK);
    assert.equal(ok.authenticated, true);
    assert.equal(ok.email, "dev@example.com");
    assert.deepEqual(ok.accounts, [
      { name: "Manatek Cloud", id: "0123456789abcdef0123456789abcdef" },
      { name: "Personal Account", id: "fedcba9876543210fedcba9876543210" },
    ]);

    const unauth = parseWranglerWhoami(
      "You are not authenticated. Please run `wrangler login`.",
    );
    assert.equal(unauth.authenticated, false);
    assert.deepEqual(unauth.accounts, []);
  });

  it("inspectCloudflareSetupState reports ok, missing auth, and placeholder warnings", () => {
    const allOk = inspectCloudflareSetupState({
      whoamiOutput: SAMPLE_WHOAMI_OK,
      authListOutput: SAMPLE_AUTH_LIST_TABLE,
      wranglerConfigContent:
        '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"0123456789abcdef0123456789abcdef"}]}',
    });
    assert.ok(allOk.every((i) => i.status === "ok"));

    const warned = inspectCloudflareSetupState({
      whoamiOutput: "You are not authenticated.",
      authListOutput: "",
      wranglerConfigContent:
        '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"REPLACE_WITH_HYPERDRIVE_ID"}]}',
    });
    assert.equal(
      warned.find((i) => i.area === "wrangler auth")?.status,
      "missing",
    );
    assert.equal(
      warned.find((i) => i.area === "auth profiles")?.status,
      "warn",
    );
    assert.equal(
      warned.find((i) => i.area === "apps/api/wrangler.jsonc")?.status,
      "warn",
    );
  });

  it("reads Hyperdrive ID from env.staging and avoids false setup:staging warnings", () => {
    const config = (stagingId) => `{
  "name": "demo-api",
  "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "REPLACE_WITH_HYPERDRIVE_ID" }],
  "env": {
    "staging": {
      "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "${stagingId}" }],
    },
  },
}`;
    const meta = extractWranglerMeta(
      config("0123456789abcdef0123456789abcdef"),
    );
    assert.equal(meta.workerName, "demo-api");
    assert.equal(meta.hasStagingEnv, true);
    assert.equal(meta.hyperdriveId, "0123456789abcdef0123456789abcdef");

    const configured = inspectCloudflareSetupState({
      whoamiOutput: SAMPLE_WHOAMI_OK,
      authListOutput: SAMPLE_AUTH_LIST_TABLE,
      wranglerConfigContent: config("0123456789abcdef0123456789abcdef"),
    });
    assert.equal(
      configured.find((i) => i.area === "apps/api/wrangler.jsonc")?.status,
      "ok",
    );

    const pending = inspectCloudflareSetupState({
      whoamiOutput: SAMPLE_WHOAMI_OK,
      authListOutput: SAMPLE_AUTH_LIST_TABLE,
      wranglerConfigContent: config("REPLACE_WITH_STAGING_HYPERDRIVE_ID"),
    });
    assert.equal(
      pending.find((i) => i.area === "apps/api/wrangler.jsonc")?.status,
      "warn",
    );

    const legacy = extractWranglerMeta(
      '{"name":"demo-api","hyperdrive":[{"id":"0123456789abcdef0123456789abcdef"}]}',
    );
    assert.equal(legacy.hasStagingEnv, false);
    assert.equal(legacy.hyperdriveId, "0123456789abcdef0123456789abcdef");
  });

  it("withCanonicalTty restores canonical mode so interactive child prompts accept Enter (Node & Bun)", (t) => {
    const pyCheck = spawnSync("python3", ["--version"], { encoding: "utf8" });
    if (pyCheck.status !== 0) {
      t.skip("python3 is required for PTY regression test");
      return;
    }

    const scriptUrl = new URL(
      "../template/scripts/setup-cloudflare.mjs",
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
});
