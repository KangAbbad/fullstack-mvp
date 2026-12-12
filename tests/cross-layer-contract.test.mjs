import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, it } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");

const EXCLUDED_DOC_PREFIXES = [
  "docs/handoff/",
  "docs/retrospective/",
  "docs/adr/",
];

const NEGATION_RE =
  /\b(no|not|never|without|none|zero|tidak|jangan|tanpa|bukan|menghapus|dihapus|removed)\b/i;
const BROWSER_JWT_RE = /Browser\s*-->.*Bearer JWT/;
const WEB_DEV_VARS_RE = /apps\/web\/\.dev\.vars/;
const SCRIPT_REF_RE = /(?:bun|pnpm|npm) run ([a-zA-Z0-9:_-]+)/g;
const LOWER_SHA_RE = /^[0-9a-f]{40}$/;
const VERSION_COMMENT_RE = /^#\s*v\S+/;

function normalizePath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function walkFiles(dir, predicate = () => true) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(fullPath, predicate));
    } else if (entry.isFile() && predicate(fullPath)) {
      out.push(fullPath);
    }
  }
  return out.sort();
}

function isExcludedDocPath(relPath) {
  const norm = normalizePath(relPath).replace(/^\.\//, "");
  return EXCLUDED_DOC_PREFIXES.some(
    (prefix) => norm.startsWith(prefix) || norm.includes(`/${prefix}`),
  );
}

function readEntries(rootDir, relPaths) {
  return relPaths.map((relPath) => ({
    path: normalizePath(relPath),
    content: readFileSync(join(rootDir, relPath), "utf8"),
  }));
}

export function collectActiveAuthDocPaths(rootDir = ROOT) {
  const candidates = [];
  for (const single of [
    "README.md",
    "plugin/README.md",
  ]) {
    if (existsSync(join(rootDir, single))) candidates.push(single);
  }

  for (const dir of ["plugin/rules", "plugin/skills"]) {
    for (const fullPath of walkFiles(join(rootDir, dir), (p) =>
      p.endsWith(".md"),
    )) {
      candidates.push(normalizePath(relative(rootDir, fullPath)));
    }
  }

  return [...new Set(candidates)]
    .filter((rel) => !isExcludedDocPath(rel))
    .sort();
}

export function checkAuthBffBoundaryFiles(fileEntries) {
  const violations = [];
  for (const entry of fileEntries) {
    if (isExcludedDocPath(entry.path)) continue;
    const lines = entry.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (BROWSER_JWT_RE.test(line)) {
        violations.push({
          path: entry.path,
          line: i + 1,
          rule: "browser-bearer-jwt",
          text: line.trim(),
        });
      }
      if (WEB_DEV_VARS_RE.test(line) && !NEGATION_RE.test(line)) {
        violations.push({
          path: entry.path,
          line: i + 1,
          rule: "web-dev-vars-ref",
          text: line.trim(),
        });
      }
    }
  }
  return violations;
}

export function collectPackageScriptKeys(rootPkg) {
  const rootObj = typeof rootPkg === "string" ? JSON.parse(rootPkg) : rootPkg;
  return new Set(Object.keys(rootObj?.scripts ?? {}));
}

export function collectScriptDocPaths(rootDir = ROOT) {
  const candidates = [];
  for (const single of ["README.md", "plugin/README.md"]) {
    if (existsSync(join(rootDir, single))) candidates.push(single);
  }

  for (const fullPath of walkFiles(join(rootDir, "plugin/skills"), (p) =>
    p.endsWith(".md"),
  )) {
    candidates.push(normalizePath(relative(rootDir, fullPath)));
  }

  return [...new Set(candidates)].sort();
}

export function checkPackageScriptReferences(fileEntries, validScripts) {
  const violations = [];
  for (const entry of fileEntries) {
    const lines = entry.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (line.includes("(for example") || line.includes("illustrative"))
        continue;
      for (const match of line.matchAll(SCRIPT_REF_RE)) {
        const script = match[1];
        if (!validScripts.has(script)) {
          violations.push({
            path: entry.path,
            line: i + 1,
            script,
            text: line.trim(),
          });
        }
      }
    }
  }
  return violations;
}

export function extractThirdPartyUses(fileEntries) {
  const refs = [];
  for (const entry of fileEntries) {
    const lines = entry.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const match = line.match(/^\s*(?:-\s+)?uses:\s*([^\s#]+)(.*)$/);
      if (!match) continue;
      const spec = match[1];
      if (spec.startsWith("./")) continue;
      const comment = match[2].trim();
      const atIdx = spec.indexOf("@");
      refs.push({
        path: entry.path,
        line: i + 1,
        repo: atIdx === -1 ? spec : spec.slice(0, atIdx),
        ref: atIdx === -1 ? null : spec.slice(atIdx + 1),
        comment,
      });
    }
  }
  return refs;
}

export function checkActionShaPinning(entries) {
  const uses = extractThirdPartyUses(entries);
  const violations = [];
  for (const item of uses) {
    if (!item.ref || !LOWER_SHA_RE.test(item.ref)) {
      violations.push({ rule: "unpinned-or-invalid-sha", ...item });
    } else if (!VERSION_COMMENT_RE.test(item.comment)) {
      violations.push({ rule: "missing-version-comment", ...item });
    }
  }
  return { violations, usesCount: uses.length };
}

describe("Cross-layer contract checks", () => {
  describe("1. ADR 0008 Auth BFF Boundary", () => {
    it("passes on all active repository documentation", () => {
      const docPaths = collectActiveAuthDocPaths(ROOT);
      assert.ok(docPaths.length > 0, "Expected active docs to scan");
      const violations = checkAuthBffBoundaryFiles(readEntries(ROOT, docPaths));
      assert.deepEqual(
        violations,
        [],
        `Found ADR 0008 boundary violations: ${JSON.stringify(violations, null, 2)}`,
      );
    });

    it("rejects simulated Browser -> Bearer JWT and unnegated apps/web/.dev.vars references while allowing negated lines and excluded dirs", () => {
      const violations = checkAuthBffBoundaryFiles([
        {
          path: "README.md",
          content: [
            'Browser -->|"Bearer JWT + API calls"| Api',
            "Copy apps/web/.dev.vars.example before starting.",
            "apps/web has no apps/web/.dev.vars file under ADR 0008.",
            "Jangan buat apps/web/.dev.vars di web worker.",
          ].join("\n"),
        },
        {
          path: "docs/adr/0008-example.md",
          content:
            'Historical note: Browser -->|"Bearer JWT"| Api and apps/web/.dev.vars',
        },
        {
          path: "docs/adr/0008-api-worker-auth-bff.md",
          content: "Previously apps/web/.dev.vars held secrets.",
        },
        {
          path: "docs/handoff/20261205/01.md",
          content: "Legacy apps/web/.dev.vars reference",
        },
        {
          path: "docs/retrospective/20261205.md",
          content: "Browser --> Bearer JWT",
        },
      ]);

      assert.equal(violations.length, 2);
      assert.deepEqual(
        violations.map((v) => ({ path: v.path, line: v.line, rule: v.rule })),
        [
          { path: "README.md", line: 1, rule: "browser-bearer-jwt" },
          { path: "README.md", line: 2, rule: "web-dev-vars-ref" },
        ],
      );
    });
  });

  describe("3. Package Script Reference Parity", () => {
    it("verifies every script referenced in active docs exists in root package.json", () => {
      const validScripts = collectPackageScriptKeys(
        readFileSync(join(ROOT, "package.json"), "utf8"),
      );
      const docPaths = collectScriptDocPaths(ROOT);
      assert.ok(
        docPaths.length > 0,
        "Expected docs to scan for script references",
      );
      const violations = checkPackageScriptReferences(
        readEntries(ROOT, docPaths),
        validScripts,
      );
      assert.deepEqual(
        violations,
        [],
        `Found undefined package script references: ${JSON.stringify(violations, null, 2)}`,
      );
    });

    it("flags unknown script references while skipping (for example and illustrative lines", () => {
      const validScripts = collectPackageScriptKeys(
        { scripts: { "lint:docs": "node scripts/lint-docs.mjs", dev: "bun run dev" } },
      );
      const violations = checkPackageScriptReferences(
        [
          {
            path: "README.md",
            content: [
              "bun run dev",
              "bun run lint:docs",
              "pnpm run nonexistent:script",
              "npm run fake_task",
              "bun run demo:only (for example, custom workflow)",
              "pnpm run illustrative:cmd # illustrative only",
            ].join("\n"),
          },
        ],
        validScripts,
      );

      assert.deepEqual(
        violations.map((v) => ({ line: v.line, script: v.script })),
        [
          { line: 3, script: "nonexistent:script" },
          { line: 4, script: "fake_task" },
        ],
      );
    });
  });

  describe("4. Workflow Action SHA Pinning", () => {
    it("verifies all third-party uses: are 40-char lowercase SHAs with # v... comments", () => {
      const files = walkFiles(
        join(ROOT, ".github"),
        (p) => p.endsWith(".yml") || p.endsWith(".yaml"),
      ).map((p) => normalizePath(relative(ROOT, p)));
      const result = checkActionShaPinning(readEntries(ROOT, files));
      assert.ok(result.usesCount > 0);
      assert.deepEqual(
        result.violations,
        [],
        `Workflow action pin violations: ${JSON.stringify(result.violations, null, 2)}`,
      );
    });

    it("ci.yml declares permissions, concurrency, timeout-minutes on every job and no template/cli/e2e jobs", () => {
      const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
      assert.match(ci, /^permissions:/m);
      assert.match(ci, /^concurrency:/m);
      const jobsBlock = ci.slice(ci.indexOf("\njobs:"));
      const jobCount = (jobsBlock.match(/^ {2}[a-z][a-z0-9-]*:\s*$/gm) ?? [])
        .length;
      const timeoutCount = (jobsBlock.match(/^ {4}timeout-minutes:/gm) ?? [])
        .length;
      assert.ok(jobCount > 0);
      assert.equal(timeoutCount, jobCount);
      assert.doesNotMatch(ci, /template\/|cli-smoke|e2e/);
    });

    it("flags unpinned/uppercase SHAs and missing version comments in simulated workflows", () => {
      const sha = "a".repeat(40);
      const { violations } = checkActionShaPinning([
        {
          path: "a.yml",
          content: [
            `      - uses: actions/checkout@${sha} # v4.0.0`,
            "      - uses: actions/setup-node@v4",
            `      - uses: foo/bar@${"A".repeat(40)} # v1.0.0`,
            `      - uses: foo/baz@${sha}`,
            "      - uses: ./.github/actions/local",
          ].join("\n"),
        },
      ]);
      assert.deepEqual(
        violations.map((v) => `${v.rule}:${v.line}`),
        [
          "unpinned-or-invalid-sha:2",
          "unpinned-or-invalid-sha:3",
          "missing-version-comment:4",
        ],
      );
    });
  });

  describe("5. Kit Rule, Skill, and ADR Invariants", () => {
    it("keeps plugin rules, skills, and ADR index present and mvp-migrate removed", () => {
      for (const rel of ["plugin/rules/AGENTS.md", "docs/adr/README.md"]) {
        assert.ok(existsSync(join(ROOT, rel)), `${rel} must exist`);
      }
      for (const entry of readdirSync(join(ROOT, "plugin/skills"), {
        withFileTypes: true,
      })) {
        if (!entry.isDirectory()) continue;
        assert.ok(
          existsSync(join(ROOT, "plugin/skills", entry.name, "SKILL.md")),
          `plugin/skills/${entry.name}/SKILL.md must exist`,
        );
      }
      assert.equal(
        existsSync(join(ROOT, "plugin/skills/mvp-migrate")),
        false,
        "mvp-migrate was removed with the CLI/template split (ADR 0003)",
      );
      assert.equal(existsSync(join(ROOT, "template")), false);
      assert.equal(existsSync(join(ROOT, "bin")), false);
    });

    it("lists every ADR file in docs/adr/README.md", () => {
      const dir = join(ROOT, "docs/adr");
      const index = readFileSync(join(dir, "README.md"), "utf8");
      for (const name of readdirSync(dir)) {
        if (!/^\d{4}-.+\.md$/.test(name) || name === "0000-template.md") continue;
        assert.ok(index.includes(name), `${name} missing from ADR index`);
      }
    });
  });

  describe("6. Removed --target CLI Flag Guard", () => {
    const findStaleTargetFlags = (docs) => {
      const hits = [];
      for (const { path, content } of docs) {
        const lines = content.split(/\r?\n/);
        for (let i = 0; i < lines.length; i += 1) {
          if (
            /(?:install-plugin|update-plugin)[^\n]*--target\b/.test(lines[i])
          ) {
            hits.push({ path, line: i + 1, text: lines[i].trim() });
          }
        }
      }
      return hits;
    };

    it("forbids removed --target flag on fullstack-mvp plugin commands in README.md and plugin/README.md", () => {
      const docs = ["README.md", "plugin/README.md"].map((rel) => ({
        path: rel,
        content: readFileSync(join(ROOT, rel), "utf8"),
      }));
      assert.deepEqual(findStaleTargetFlags(docs), []);
    });

    it("flags simulated --target usage on install-plugin or update-plugin", () => {
      const hits = findStaleTargetFlags([
        {
          path: "README.md",
          content:
            "bunx github:KangAbbad/fullstack-mvp install-plugin --target antigravity\n",
        },
      ]);
      assert.equal(hits.length, 1);
    });
  });
});
