import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, describe, it } from "node:test";

import {
  buildGhAccountChoices,
  buildHyperdriveCreateArgs,
  buildPostgresPoolerUri,
  classifyHyperdriveError,
  extractCustomEnvKeys,
  extractHyperdriveId,
  buildProdGithubSecrets,
  buildStagingGithubPlan,
  extractWranglerConfigMeta,
  findWranglerStagingRange,
  findExistingHyperdriveId,
  formatMaskedSecretLine,
  formatPostStagingChecklist,
  formatResponsivePrompt,
  inspectSetupState,
  GH_LOGIN_SCOPES,
  isLikelyUrlEncoded,
  isWorkerNotDeployedError,
  mergeEnvContent,
  parseEnvContent,
  parseSupabaseStatusOutput,
  patchWranglerHyperdriveId,
  patchWranglerWebOrigin,
  readWranglerWebOrigin,
  wrapTerminalText,
} from "../template/scripts/setup-infra.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const SCRIPT_PATH = join(ROOT, "template", "scripts", "setup-infra.mjs");
const tempDirs = [];

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

describe("template/scripts/setup-infra.mjs", () => {
  after(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("passes Node.js syntax check", () => {
    const res = spawnSync(process.execPath, ["--check", SCRIPT_PATH], {
      encoding: "utf8",
    });
    assert.equal(res.status, 0, res.stderr);
  });

  it("URL-encodes special characters in DB password when overriding [YOUR-PASSWORD]", () => {
    const { uri, portWarning } = buildPostgresPoolerUri({
      rawUri:
        "postgresql://postgres.abc123:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres",
      password: "p@ss#w%rd?/&:123",
    });
    assert.equal(portWarning, null);
    assert.equal(
      uri,
      "postgresql://postgres.abc123:p%40ss%23w%25rd%3F%2F%26%3A123@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres",
    );
  });

  it("rejects transaction pooler port 6543 with Session Pooler (:5432) guidance and never leaks passwords", () => {
    const secretPass = "Super$ecretPass#6543!";
    assert.throws(
      () =>
        buildPostgresPoolerUri({
          rawUri: `postgresql://postgres.abc123:${secretPass}@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`,
        }),
      (err) => {
        assert.match(err.message, /6543/);
        assert.match(err.message, /Transaction Pooler/i);
        assert.match(err.message, /Session pooler/i);
        assert.match(err.message, /5432/);
        assert.ok(
          !err.message.includes(secretPass),
          "error message must not leak raw password",
        );
        return true;
      },
    );

    assert.throws(
      () =>
        buildPostgresPoolerUri({
          projectRef: "abc123",
          poolerHost: "aws-0-ap-southeast-1.pooler.supabase.com",
          password: secretPass,
          port: "6543",
        }),
      (err) => {
        assert.match(err.message, /Session pooler/i);
        assert.match(err.message, /5432/);
        assert.ok(
          !err.message.includes(secretPass),
          "error message must not leak password",
        );
        return true;
      },
    );

    assert.throws(
      () =>
        buildPostgresPoolerUri({
          projectRef: "abc123",
          poolerHost: "aws-0-ap-southeast-1.pooler.supabase.com:6543",
          password: secretPass,
        }),
      (err) => {
        assert.match(err.message, /5432/);
        assert.ok(
          !err.message.includes(secretPass),
          "error message must not leak password",
        );
        return true;
      },
    );
  });

  it("formatPostStagingChecklist includes Redirect URL callback, Confirm email guidance, and next dev command", () => {
    const checklist = formatPostStagingChecklist({
      webOrigin: "http://localhost:3760",
    });
    assert.match(
      checklist,
      /Supabase Dashboard -> Authentication -> URL Configuration/,
    );
    assert.match(checklist, /http:\/\/localhost:3760\/api\/auth\/callback/);
    assert.match(checklist, /http:\/\/localhost:3760\/\*\*/);
    assert.match(checklist, /Confirm email/);
    assert.match(checklist, /2 emails\/hour/);
    assert.match(checklist, /bun run dev/);

    const custom = formatPostStagingChecklist({
      webOrigin: "http://localhost:3760/",
      pm: "pnpm",
    });
    assert.match(custom, /http:\/\/localhost:3760\/api\/auth\/callback/);
    assert.match(custom, /pnpm run dev/);
  });

  it("merges env updates while preserving comments and unrelated custom keys", () => {
    const existing = [
      "# Custom header",
      "ENVIRONMENT=staging",
      "DATABASE_URL=old-url",
      "CUSTOM_THIRD_PARTY_TOKEN=keep-me-123",
      "VITE_SUPABASE_URL=https://legacy.supabase.co",
      "",
    ].join("\n");

    const merged = mergeEnvContent(existing, {
      DATABASE_URL: "postgresql://new-url",
      SUPABASE_URL: "https://demo.supabase.co",
      VITE_SUPABASE_URL: null,
    });
    const parsed = parseEnvContent(merged);

    assert.equal(parsed.ENVIRONMENT, "staging");
    assert.equal(parsed.DATABASE_URL, "postgresql://new-url");
    assert.equal(parsed.SUPABASE_URL, "https://demo.supabase.co");
    assert.equal(parsed.CUSTOM_THIRD_PARTY_TOKEN, "keep-me-123");
    assert.equal(parsed.VITE_SUPABASE_URL, undefined);
    assert.doesNotMatch(merged, /VITE_SUPABASE_URL/);
    assert.match(merged, /# Custom header/);
  });

  it("extracts Hyperdrive ID from JSON and CLI text outputs", () => {
    const sampleId = "0123456789abcdef0123456789abcdef";
    assert.equal(
      extractHyperdriveId(JSON.stringify({ id: sampleId })),
      sampleId,
    );
    assert.equal(
      extractHyperdriveId(
        `Created new Hyperdrive config\n  id: ${sampleId}\n  name: demo-db\n`,
      ),
      sampleId,
    );
    assert.equal(
      findExistingHyperdriveId(
        `│ ${sampleId} │ demo-db │ aws-0-ap-southeast-1.pooler.supabase.com │`,
        "demo-db",
      ),
      sampleId,
    );
  });

  it("patches Hyperdrive ID in wrangler.jsonc without breaking JSONC structure", () => {
    const sampleId = "fedcba9876543210fedcba9876543210";
    const wrangler = `{
  // Keep comment
  "name": "demo-api",
  "hyperdrive": [
    {
      "binding": "HYPERDRIVE",
      "id": "REPLACE_WITH_HYPERDRIVE_ID",
      "localConnectionString": "postgresql://postgres:postgres@127.0.0.1:3763/postgres",
    },
  ],
  "r2_buckets": [
    {
      "binding": "UPLOADS_BUCKET",
      "bucket_name": "demo-uploads",
      "preview_bucket_name": "demo-uploads-staging",
    },
  ],
}`;

    const patched = patchWranglerHyperdriveId(wrangler, sampleId);
    assert.match(patched, /\/\/ Keep comment/);
    assert.match(patched, new RegExp(`"id": "${sampleId}"`));
    assert.doesNotMatch(patched, /REPLACE_WITH_HYPERDRIVE_ID/);

    const meta = extractWranglerConfigMeta(patched);
    assert.equal(meta.workerName, "demo-api");
    assert.equal(meta.hyperdriveId, sampleId);
    assert.deepEqual(meta.buckets, ["demo-uploads", "demo-uploads-staging"]);
  });

  it("parses supabase status -o env output for Local + Docker mode", () => {
    const parsed = parseSupabaseStatusOutput(
      'API_URL="http://127.0.0.1:3762"\nDB_URL="postgresql://postgres:postgres@127.0.0.1:3763/postgres"\nPUBLISHABLE_KEY="sb_publishable_local_123"\n',
    );
    assert.equal(parsed.apiUrl, "http://127.0.0.1:3762");
    assert.equal(
      parsed.dbUrl,
      "postgresql://postgres:postgres@127.0.0.1:3763/postgres",
    );
    assert.equal(parsed.publishableKey, "sb_publishable_local_123");
  });

  const DUAL_ENV_WRANGLER = `{
  "name": "demo-api",
  // top-level is production
  "hyperdrive": [
    {
      "binding": "HYPERDRIVE",
      "id": "REPLACE_WITH_HYPERDRIVE_ID",
    },
  ],
  "r2_buckets": [
    { "binding": "UPLOADS_BUCKET", "bucket_name": "demo-uploads", "preview_bucket_name": "demo-uploads-staging" },
  ],
  "env": {
    "staging": {
      "vars": { "ENVIRONMENT": "staging" /* } brace in comment */ },
      "hyperdrive": [
        {
          "binding": "HYPERDRIVE",
          "id": "REPLACE_WITH_STAGING_HYPERDRIVE_ID",
        },
      ],
      "r2_buckets": [{ "binding": "UPLOADS_BUCKET", "bucket_name": "demo-uploads-staging" }],
    },
  },
}`;

  it("patches env.staging Hyperdrive ID without touching production top-level", () => {
    const id = "aaaaaaaabbbbbbbbccccccccdddddddd";
    const patched = patchWranglerHyperdriveId(DUAL_ENV_WRANGLER, id, {
      env: "staging",
    });
    assert.match(patched, /"id": "REPLACE_WITH_HYPERDRIVE_ID"/);
    assert.doesNotMatch(patched, /REPLACE_WITH_STAGING_HYPERDRIVE_ID/);
    assert.equal(
      extractWranglerConfigMeta(patched, { env: "staging" }).hyperdriveId,
      id,
    );
    assert.equal(
      extractWranglerConfigMeta(patched, { env: "production" }).hyperdriveId,
      "REPLACE_WITH_HYPERDRIVE_ID",
    );
  });

  it("patches production top-level Hyperdrive ID without touching env.staging", () => {
    const id = "11111111222222223333333344444444";
    for (const options of [{ env: "production" }, undefined]) {
      const patched = patchWranglerHyperdriveId(DUAL_ENV_WRANGLER, id, options);
      assert.match(patched, /"id": "REPLACE_WITH_STAGING_HYPERDRIVE_ID"/);
      assert.doesNotMatch(patched, /"id": "REPLACE_WITH_HYPERDRIVE_ID"/);
      assert.equal(extractWranglerConfigMeta(patched).hyperdriveId, id);
      assert.match(patched, /top-level is production/);
    }
  });

  it("staging patch falls back to top-level only when env.staging block is absent", () => {
    const legacy =
      '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"REPLACE_WITH_HYPERDRIVE_ID"}]}';
    const id = "fedcba9876543210fedcba9876543210";
    assert.equal(findWranglerStagingRange(legacy), null);
    const patched = patchWranglerHyperdriveId(legacy, id, { env: "staging" });
    assert.equal(
      extractWranglerConfigMeta(patched, { env: "staging" }).hyperdriveId,
      id,
    );

    const stagingNoHyperdrive =
      '{"name":"demo-api","hyperdrive":[{"id":"REPLACE_WITH_HYPERDRIVE_ID"}],"env":{"staging":{"vars":{}}}}';
    assert.throws(
      () =>
        patchWranglerHyperdriveId(stagingNoHyperdrive, id, { env: "staging" }),
      /env\.staging/,
    );
  });

  it("extractWranglerConfigMeta separates R2 buckets and Hyperdrive per environment", () => {
    const staging = extractWranglerConfigMeta(DUAL_ENV_WRANGLER, {
      env: "staging",
    });
    assert.equal(staging.workerName, "demo-api");
    assert.equal(staging.hasStagingEnv, true);
    assert.equal(staging.hyperdriveId, "REPLACE_WITH_STAGING_HYPERDRIVE_ID");
    assert.deepEqual(staging.buckets, ["demo-uploads-staging"]);

    const production = extractWranglerConfigMeta(DUAL_ENV_WRANGLER, {
      env: "production",
    });
    assert.equal(production.hyperdriveId, "REPLACE_WITH_HYPERDRIVE_ID");
    assert.deepEqual(production.buckets, [
      "demo-uploads",
      "demo-uploads-staging",
    ]);
  });

  it("inspectSetupState reads staging Hyperdrive status from env.staging", () => {
    const dir = makeTempDir("setup-check-staging-");
    mkdirSync(join(dir, "apps/api"), { recursive: true });
    const wranglerPath = join(dir, "apps/api/wrangler.jsonc");
    const hyperdriveCheck = () =>
      inspectSetupState(dir).find(
        (c) => c.area === "apps/api/wrangler.jsonc (HYPERDRIVE)",
      );

    writeFileSync(
      wranglerPath,
      patchWranglerHyperdriveId(
        DUAL_ENV_WRANGLER,
        "11111111222222223333333344444444",
      ),
    );
    assert.equal(hyperdriveCheck()?.status, "placeholder");

    writeFileSync(
      wranglerPath,
      patchWranglerHyperdriveId(
        DUAL_ENV_WRANGLER,
        "aaaaaaaabbbbbbbbccccccccdddddddd",
        {
          env: "staging",
        },
      ),
    );
    assert.equal(hyperdriveCheck()?.status, "ok");
  });

  it("builds staging GitHub secrets/variables and prod secrets per workflow contract", () => {
    const plan = buildStagingGithubPlan({
      cloudflareApiToken: "cfat_x",
      cloudflareAccountId: "acc",
      supabaseUrl: "https://s.supabase.co",
      publishableKey: "sb_publishable_1",
      migrateDatabaseUrl: "postgresql://u:p@h:5432/postgres",
    });
    assert.deepEqual(
      plan.secrets.map(([name]) => name),
      [
        "CLOUDFLARE_API_TOKEN",
        "CLOUDFLARE_ACCOUNT_ID",
        "STAGING_SUPABASE_URL",
        "STAGING_SUPABASE_PUBLISHABLE_KEY",
        "STAGING_MIGRATE_DATABASE_URL",
        "PREVIEW_SUPABASE_PUBLISHABLE_KEY",
      ],
    );
    assert.deepEqual(plan.variables, [
      ["PREVIEW_SUPABASE_URL", "https://s.supabase.co"],
    ]);

    const skipped = buildStagingGithubPlan({
      supabaseUrl: "u",
      publishableKey: "k",
    });
    assert.ok(
      !skipped.secrets.some(([name]) => name.startsWith("CLOUDFLARE_")),
    );

    const prod = buildProdGithubSecrets({
      cloudflareAccountId: "acc",
      supabaseUrl: "u",
      publishableKey: "k",
      migrateDatabaseUrl: "d",
    });
    assert.deepEqual(
      prod.map(([name]) => name),
      [
        "CLOUDFLARE_ACCOUNT_ID",
        "PROD_SUPABASE_URL",
        "PROD_SUPABASE_PUBLISHABLE_KEY",
        "PROD_MIGRATE_DATABASE_URL",
      ],
    );
  });

  it("inspectSetupState reports status without ever leaking secret values", () => {
    const dir = makeTempDir("setup-check-");
    mkdirSync(join(dir, "apps/web"), { recursive: true });
    mkdirSync(join(dir, "apps/api"), { recursive: true });

    const superSecret = "SUPER_SECRET_DB_PASS_999";
    writeFileSync(
      join(dir, "apps/web/.env.local"),
      "VITE_API_URL=http://localhost:3761\n",
    );
    const apiEnv = [
      "ENVIRONMENT=staging",
      "SUPABASE_URL=https://demo.supabase.co",
      "SUPABASE_PUBLISHABLE_KEY=sb_publishable_123",
      `DATABASE_URL=postgresql://postgres.demo:${superSecret}@aws-0.pooler.supabase.com:5432/postgres`,
      `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://postgres.demo:${superSecret}@aws-0.pooler.supabase.com:5432/postgres`,
    ].join("\n");
    writeFileSync(join(dir, "apps/api/.dev.vars"), apiEnv);
    writeFileSync(join(dir, "apps/api/.env.local"), apiEnv);
    writeFileSync(
      join(dir, "apps/api/wrangler.jsonc"),
      '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"0123456789abcdef0123456789abcdef"}]}',
    );

    const checks = inspectSetupState(dir);
    // web/.env.local, api/.dev.vars, api/.env.local, wrangler HYPERDRIVE
    assert.equal(checks.length, 4);
    assert.ok(checks.every((c) => c.status === "ok"));
    assert.doesNotMatch(JSON.stringify(checks), new RegExp(superSecret));

    const cliCheck = spawnSync(process.execPath, [SCRIPT_PATH, "check"], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.equal(cliCheck.status, 0, cliCheck.stderr);
    assert.doesNotMatch(cliCheck.stdout, new RegExp(superSecret));
  });

  it("handles [YOUR-DATABASE-PASSWORD] placeholder in URI builder and inspectSetupState", () => {
    const { uri } = buildPostgresPoolerUri({
      rawUri:
        "postgresql://postgres.abc123:[YOUR-DATABASE-PASSWORD]@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
      password: "Manatek@2026",
    });
    assert.equal(
      uri,
      "postgresql://postgres.abc123:Manatek%402026@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
    );

    assert.throws(
      () =>
        buildPostgresPoolerUri({
          rawUri:
            "postgresql://postgres.abc123:[YOUR-DATABASE-PASSWORD]@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
        }),
      /placeholder/i,
    );

    for (const placeholderPass of [
      "[YOUR-DATABASE-PASSWORD]",
      "%5BYOUR-DATABASE-PASSWORD%5D",
    ]) {
      const dir = makeTempDir("setup-placeholder-");
      mkdirSync(join(dir, "apps/web"), { recursive: true });
      mkdirSync(join(dir, "apps/api"), { recursive: true });
      writeFileSync(
        join(dir, "apps/web/.env.local"),
        "VITE_API_URL=http://localhost:3761\n",
      );
      const apiEnv = [
        "ENVIRONMENT=staging",
        "SUPABASE_URL=https://demo.supabase.co",
        "SUPABASE_PUBLISHABLE_KEY=sb_publishable_123",
        `DATABASE_URL=postgresql://postgres.demo:${placeholderPass}@aws-1.pooler.supabase.com:5432/postgres`,
        `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://postgres.demo:${placeholderPass}@aws-1.pooler.supabase.com:5432/postgres`,
      ].join("\n");
      writeFileSync(join(dir, "apps/api/.dev.vars"), apiEnv);
      writeFileSync(join(dir, "apps/api/.env.local"), apiEnv);
      writeFileSync(
        join(dir, "apps/api/wrangler.jsonc"),
        '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"0123456789abcdef0123456789abcdef"}]}',
      );
      const checks = inspectSetupState(dir);
      const devVars = checks.find((c) => c.area === "apps/api/.dev.vars");
      assert.equal(devVars?.status, "placeholder");
    }
  });

  it("parses embedded passwords containing raw @ and strips surrounding URI quotes", () => {
    const { uri } = buildPostgresPoolerUri({
      rawUri:
        '"postgresql://postgres.abc123:p@ss@2026@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres"',
    });
    assert.equal(
      uri,
      "postgresql://postgres.abc123:p%40ss%402026@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
    );
  });

  it("detects URL-encoded passwords and prevents double URL-encoding when alreadyEncoded is true", () => {
    assert.equal(isLikelyUrlEncoded("Manatek%402026"), true);
    assert.equal(isLikelyUrlEncoded("p@ss#w%rd"), false);
    assert.equal(isLikelyUrlEncoded("plain123"), false);

    const { uri: noDoubleEncode } = buildPostgresPoolerUri({
      rawUri:
        "postgresql://postgres.abc123:[YOUR-DATABASE-PASSWORD]@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
      password: "Manatek%402026",
      alreadyEncoded: true,
    });
    assert.equal(
      noDoubleEncode,
      "postgresql://postgres.abc123:Manatek%402026@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
    );

    const { uri: literalPercent } = buildPostgresPoolerUri({
      rawUri:
        "postgresql://postgres.abc123:[YOUR-DATABASE-PASSWORD]@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
      password: "Manatek%402026",
      alreadyEncoded: false,
    });
    assert.equal(
      literalPercent,
      "postgresql://postgres.abc123:Manatek%25402026@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
    );
  });

  it("builds Hyperdrive create args with --caching-disabled and classifies code 2013 errors", () => {
    const args = buildHyperdriveCreateArgs(
      "demo-db",
      "postgresql://user:pass@host:5432/postgres",
    );
    assert.deepEqual(args, [
      "hyperdrive",
      "create",
      "demo-db",
      "--connection-string=postgresql://user:pass@host:5432/postgres",
      "--caching-disabled",
    ]);

    assert.equal(
      classifyHyperdriveError("Invalid database credentials. [code: 2013]"),
      "invalid_credentials",
    );
    assert.equal(classifyHyperdriveError("Network timeout"), "other");
  });

  it("never leaks secret characters to PTY stdout after readline text prompt (Node & Bun)", (t) => {
    const pyCheck = spawnSync("python3", ["--version"], { encoding: "utf8" });
    if (pyCheck.status !== 0) {
      t.skip("python3 is required for PTY regression test");
      return;
    }

    const scriptUrl = new URL(
      "../template/scripts/setup-infra.mjs",
      import.meta.url,
    ).href;
    const ptyRunner = `
import json, os, pty, select, subprocess, sys, time
runtime, script_url = sys.argv[1], sys.argv[2]
js = f"""import {{ createPrompter }} from {json.dumps(script_url)};
const p = createPrompter();
await p.text("Pooler URI");
const s = await p.secret("DB Password");
const c = await p.confirm("Proceed?", true);
p.close();
console.log("RESULT=" + JSON.stringify({{ s, c }}));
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
out += wait_for(master, b"Pooler URI: ")
os.write(master, b"postgresql://u:p@h:5432/db\\r")
out += wait_for(master, b"DB Password: ")
os.write(master, b"Secx")
time.sleep(0.05)
os.write(master, b"\\x7f")
time.sleep(0.05)
os.write(master, b"\\x1b[200~ret@123\\x1b[201~\\r")
out += wait_for(master, b"Proceed?")
os.write(master, b"y\\r")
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
text = out.decode("utf-8", "replace")
print(json.dumps({"rc": rc, "out": text}))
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

      const [beforeResult, resultLine = ""] = payload.out.split("RESULT=");
      assert.doesNotMatch(
        beforeResult,
        /Secret|Secx|ret@123/,
        `${runtime} leaked plaintext secret to PTY`,
      );
      assert.match(
        beforeResult,
        /\*{10}/,
        `${runtime} should mask 10 characters with *`,
      );
      const parsedResult = JSON.parse(resultLine.trim());
      assert.equal(parsedResult.s, "Secret@123");
      assert.equal(parsedResult.c, true);
    }
  });

  it("extractCustomEnvKeys separates active required keys from commented optional keys", () => {
    const example = [
      "# Comment header",
      "ENVIRONMENT=staging",
      "# ENVIRONMENT=development",
      "SUPABASE_URL=https://demo.supabase.co",
      "PAYMENT_API_KEY=REPLACE_WITH_PAYMENT_KEY",
      "# RESEND_API_KEY=",
      "# WEBHOOK_SECRET=",
      "APP_LOCALE=id-ID",
    ].join("\n");

    const parsed = extractCustomEnvKeys(example, [
      "ENVIRONMENT",
      "SUPABASE_URL",
      "APP_LOCALE",
    ]);
    assert.deepEqual(parsed.required, ["PAYMENT_API_KEY"]);
    assert.deepEqual(parsed.optional, ["RESEND_API_KEY", "WEBHOOK_SECRET"]);
  });

  it("inspectSetupState auto-detects custom required and optional keys from .env.example without leaking secrets", () => {
    const dir = makeTempDir("setup-custom-env-");
    mkdirSync(join(dir, "apps/web"), { recursive: true });
    mkdirSync(join(dir, "apps/api"), { recursive: true });

    writeFileSync(
      join(dir, "apps/web/.env.example"),
      "# VITE_API_URL=http://localhost:3761\n",
    );
    writeFileSync(
      join(dir, "apps/web/.env.local"),
      "VITE_API_URL=http://localhost:3761\n",
    );

    writeFileSync(
      join(dir, "apps/api/.env.example"),
      [
        "ENVIRONMENT=staging",
        "SUPABASE_URL=https://demo.supabase.co",
        "SUPABASE_PUBLISHABLE_KEY=REPLACE_WITH_STG_SB_PUBLISHABLE_KEY",
        "DATABASE_URL=postgresql://postgres.demo:REPLACE_WITH_PASSWORD@aws-1.pooler.supabase.com:5432/postgres",
        "CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://postgres.demo:REPLACE_WITH_PASSWORD@aws-1.pooler.supabase.com:5432/postgres",
        "CUSTOM_GATEWAY_TOKEN=REPLACE_WITH_GATEWAY_TOKEN",
        "# RESEND_API_KEY=",
      ].join("\n"),
    );

    const baseApiVars = [
      "ENVIRONMENT=staging",
      "SUPABASE_URL=https://demo.supabase.co",
      "SUPABASE_PUBLISHABLE_KEY=sb_publishable_123",
      "DATABASE_URL=postgresql://postgres.demo:secret123@aws-1.pooler.supabase.com:5432/postgres",
      "CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://postgres.demo:secret123@aws-1.pooler.supabase.com:5432/postgres",
    ];
    writeFileSync(join(dir, "apps/api/.env.local"), baseApiVars.join("\n"));
    writeFileSync(join(dir, "apps/api/.dev.vars"), baseApiVars.join("\n"));
    writeFileSync(
      join(dir, "apps/api/wrangler.jsonc"),
      '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"0123456789abcdef0123456789abcdef"}]}',
    );

    // Missing required custom key -> fails check
    const missingChecks = inspectSetupState(dir);
    const customMissing = missingChecks.find(
      (c) => c.area === "apps/api/.dev.vars (custom)",
    );
    assert.equal(customMissing?.status, "missing");
    assert.match(customMissing?.detail || "", /CUSTOM_GATEWAY_TOKEN/);

    const optionalUnset = missingChecks.find(
      (c) => c.area === "apps/api/.dev.vars (optional)",
    );
    assert.equal(optionalUnset?.status, "optional");
    assert.match(optionalUnset?.detail || "", /RESEND_API_KEY/);

    // Fill required custom key; leave optional unset -> check exits 0 and never leaks secret
    const customSecret = "SUPER_SECRET_CUSTOM_TOKEN_789";
    writeFileSync(
      join(dir, "apps/api/.dev.vars"),
      [...baseApiVars, `CUSTOM_GATEWAY_TOKEN=${customSecret}`].join("\n"),
    );

    const cliRes = spawnSync(process.execPath, [SCRIPT_PATH, "check"], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.equal(cliRes.status, 0, cliRes.stdout + cliRes.stderr);
    assert.match(cliRes.stdout, /OPTIONAL/);
    assert.doesNotMatch(cliRes.stdout, new RegExp(customSecret));
  });

  it("caps masked secret redraw lines to terminal width to prevent line-wrap duplication", () => {
    const shortLine = formatMaskedSecretLine("Token: ", 8, 80);
    assert.equal(shortLine, "Token: ********");

    const longLine = formatMaskedSecretLine(
      "CLOUDFLARE_API_TOKEN (masked, optional): ",
      64,
      80,
    );
    assert.ok(
      longLine.length <= 79,
      `expected <= 79 chars, got ${longLine.length}`,
    );
    assert.match(longLine, /\[64 chars\]$/);
    assert.ok(!longLine.includes("\n"));
  });

  it("builds gh account choices defaulting to repo owner match or active account", () => {
    const accounts = [
      { username: "KangAbbad", active: true },
      { username: "babehwash-laundry", active: false },
    ];

    const ownerMatch = buildGhAccountChoices(accounts, "babehwash-laundry");
    assert.equal(ownerMatch.defaultIndex, 2);
    assert.equal(ownerMatch.options.length, 3);
    assert.match(ownerMatch.options[1].label, /matches repo owner/);
    assert.equal(ownerMatch.options[2].type, "login");

    const orgFallback = buildGhAccountChoices(accounts, "some-org");
    assert.equal(orgFallback.defaultIndex, 1);
    assert.match(orgFallback.options[0].label, /\(active\)/);
  });

  it("wraps long prompts and URLs cleanly to terminal viewport width", () => {
    const wrapped = wrapTerminalText(
      "Supabase Staging Project URL (https://<ref>.supabase.co)",
      40,
    );
    const lines = wrapped.split("\n");
    assert.ok(lines.length >= 2);
    assert.ok(lines.every((line) => line.length <= 40));

    const shortPrompt = formatResponsivePrompt("Pooler URI", "", 80);
    assert.equal(shortPrompt.header, "");
    assert.equal(shortPrompt.prompt, "Pooler URI: ");

    const longPrompt = formatResponsivePrompt(
      "Supabase Staging Project URL (https://<ref>.supabase.co)",
      " (https://hplixysclbyrqltilplo.supabase.co)",
      80,
    );
    assert.equal(longPrompt.prompt, "  > ");
    assert.match(
      longPrompt.header,
      /https:\/\/hplixysclbyrqltilplo\.supabase\.co/,
    );
    assert.doesNotMatch(longPrompt.header, /supabas\ne\.co/);
  });

  it("patches WEB_ORIGIN per environment without touching the other scope", () => {
    const content = readFileSync(
      join(ROOT, "template/apps/api/wrangler.jsonc"),
      "utf8",
    );
    const staging = patchWranglerWebOrigin(content, "https://stg.example.com", {
      env: "staging",
    });
    assert.equal(
      readWranglerWebOrigin(staging, { env: "staging" }),
      "https://stg.example.com",
    );
    assert.match(
      readWranglerWebOrigin(staging, { env: "production" }),
      /localhost/,
    );
    const prod = patchWranglerWebOrigin(staging, "https://app.example.com", {
      env: "production",
    });
    assert.equal(
      readWranglerWebOrigin(prod, { env: "production" }),
      "https://app.example.com",
    );
    assert.equal(
      readWranglerWebOrigin(prod, { env: "staging" }),
      "https://stg.example.com",
    );
    assert.throws(() => patchWranglerWebOrigin(content, 'bad"origin'));
  });

  it("patches production Hyperdrive id at top level only", () => {
    const content = readFileSync(
      join(ROOT, "template/apps/api/wrangler.jsonc"),
      "utf8",
    );
    const patched = patchWranglerHyperdriveId(content, "a".repeat(32), {
      env: "production",
    });
    assert.equal(
      extractWranglerConfigMeta(patched).hyperdriveId,
      "a".repeat(32),
    );
    assert.match(
      extractWranglerConfigMeta(patched, { env: "staging" }).hyperdriveId,
      /REPLACE_WITH_STAGING/,
    );
  });

  it("detects never-deployed Worker secret errors and aligns gh login scopes", () => {
    assert.ok(
      isWorkerNotDeployedError(
        "X [ERROR] This Worker does not exist on your account. [code: 10007]",
      ),
    );
    assert.ok(!isWorkerNotDeployedError("Authentication error [code: 10000]"));
    assert.deepEqual(GH_LOGIN_SCOPES, [
      "repo",
      "workflow",
      "read:org",
      "gist",
      "project",
      "admin:public_key",
      "delete_repo",
    ]);
  });

  it("contains no gh auth switch calls", () => {
    const src = readFileSync(SCRIPT_PATH, "utf8").replace(/\/\/.*$/gm, "");
    assert.ok(!/'auth',\s*'switch'/.test(src));
  });
});
