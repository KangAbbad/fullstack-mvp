import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, it } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");

const EXCLUDED_DOC_PREFIXES = [
  "docs/handoff/",
  "docs/retrospective/",
  "docs/adr/",
  "template/docs/adr/",
];

const NEGATION_RE =
  /\b(no|not|never|without|none|zero|tidak|jangan|tanpa|bukan|menghapus|dihapus|removed)\b/i;
const BROWSER_JWT_RE = /Browser\s*-->.*Bearer JWT/;
const WEB_DEV_VARS_RE = /apps\/web\/\.dev\.vars/;
const APPLY_ENV_TARGET_RE =
  /applyEnvValues\(\s*join\(\s*targetDir\s*,\s*['"]([^'"]+)['"]\s*\)/g;
const SCRIPT_REF_RE = /(?:bun|pnpm|npm) run ([a-zA-Z0-9:_-]+)/g;
const LOWER_SHA_RE = /^[0-9a-f]{40}$/;
const VERSION_COMMENT_RE = /^#\s*v\S+/;

export const SHARED_WORKFLOW_PATHS = [
  ".github/workflows/close-staging-issues.yml",
  ".github/workflows/release-please.yml",
  ".github/workflows/security.yml",
  ".github/workflows/sync-main-to-staging.yml",
  ".github/actions/setup-toolchain/action.yml",
];

export const SYNC_INFRA_PATTERNS = [
  "scripts/setup-*.mjs",
  "scripts/lint-*.mjs",
  ".githooks/pre-commit",
  ".oxlintrc.json",
  ".github/dependabot.yml",
  ".github/actions/**",
  ".github/workflows/*.yml",
];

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
    "template/README.md",
  ]) {
    if (existsSync(join(rootDir, single))) candidates.push(single);
  }

  for (const dir of ["plugin/rules", "plugin/skills", "template/.agents"]) {
    for (const fullPath of walkFiles(join(rootDir, dir), (p) =>
      p.endsWith(".md"),
    )) {
      candidates.push(normalizePath(relative(rootDir, fullPath)));
    }
  }

  const templateDocsDir = join(rootDir, "template/docs");
  if (existsSync(templateDocsDir)) {
    for (const entry of readdirSync(templateDocsDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".md")) {
        candidates.push(`template/docs/${entry.name}`);
      }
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

export function extractApplyEnvTargets(cliSource) {
  const targets = [];
  for (const match of cliSource.matchAll(APPLY_ENV_TARGET_RE)) {
    targets.push(match[1]);
  }
  return targets;
}

export function findMissingTemplateTargets(
  cliSource,
  existingTemplatePathsOrDir,
) {
  const targets = extractApplyEnvTargets(cliSource);
  const existsFn =
    typeof existingTemplatePathsOrDir === "string"
      ? (relPath) => existsSync(join(existingTemplatePathsOrDir, relPath))
      : existingTemplatePathsOrDir instanceof Set
        ? (relPath) => existingTemplatePathsOrDir.has(relPath)
        : existingTemplatePathsOrDir;

  const missing = targets.filter((relPath) => !existsFn(relPath));
  return { targets, missing };
}

export function collectPackageScriptKeys(rootPkg, templatePkg) {
  const rootObj = typeof rootPkg === "string" ? JSON.parse(rootPkg) : rootPkg;
  const templateObj =
    typeof templatePkg === "string" ? JSON.parse(templatePkg) : templatePkg;
  return new Set([
    ...Object.keys(rootObj?.scripts ?? {}),
    ...Object.keys(templateObj?.scripts ?? {}),
  ]);
}

export function collectScriptDocPaths(rootDir = ROOT) {
  const candidates = [];
  for (const single of ["README.md", "template/README.md"]) {
    if (existsSync(join(rootDir, single))) candidates.push(single);
  }

  const templateDocsDir = join(rootDir, "template/docs");
  if (existsSync(templateDocsDir)) {
    for (const entry of readdirSync(templateDocsDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".md")) {
        candidates.push(`template/docs/${entry.name}`);
      }
    }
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

export function checkSharedFileByteEquality(pairs) {
  const diffs = [];
  for (const { relPath, rootContent, templateContent } of pairs) {
    const rootBuf = Buffer.isBuffer(rootContent)
      ? rootContent
      : Buffer.from(rootContent, "utf8");
    const templateBuf = Buffer.isBuffer(templateContent)
      ? templateContent
      : Buffer.from(templateContent, "utf8");
    if (!rootBuf.equals(templateBuf)) {
      diffs.push({
        relPath,
        rootBytes: rootBuf.length,
        templateBytes: templateBuf.length,
      });
    }
  }
  return diffs;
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

export function checkActionShaAndCommentParity(rootEntries, templateEntries) {
  const rootUses = extractThirdPartyUses(rootEntries);
  const templateUses = extractThirdPartyUses(templateEntries);
  const violations = [];

  const checkAllSha = (treeName, usesList) => {
    for (const item of usesList) {
      if (!item.ref || !LOWER_SHA_RE.test(item.ref)) {
        violations.push({
          rule: "unpinned-or-invalid-sha",
          tree: treeName,
          ...item,
        });
      }
    }
  };
  checkAllSha("root", rootUses);
  checkAllSha("template", templateUses);

  const groupByRepo = (usesList) => {
    const map = new Map();
    for (const item of usesList) {
      if (!map.has(item.repo)) map.set(item.repo, []);
      map.get(item.repo).push(item);
    }
    return map;
  };

  const rootByRepo = groupByRepo(rootUses);
  const templateByRepo = groupByRepo(templateUses);
  const sharedRepos = [...rootByRepo.keys()]
    .filter((repo) => templateByRepo.has(repo))
    .sort();

  for (const repo of sharedRepos) {
    const combined = [
      ...rootByRepo.get(repo).map((item) => ({ tree: "root", ...item })),
      ...templateByRepo
        .get(repo)
        .map((item) => ({ tree: "template", ...item })),
    ];
    const baseline = combined[0];
    for (const item of combined) {
      if (!VERSION_COMMENT_RE.test(item.comment)) {
        violations.push({
          rule: "missing-version-comment",
          repo,
          ...item,
        });
      }
      if (item.ref !== baseline.ref) {
        violations.push({
          rule: "shared-sha-mismatch",
          repo,
          expected: baseline.ref,
          actual: item.ref,
          ...item,
        });
      }
      if (item.comment !== baseline.comment) {
        violations.push({
          rule: "shared-comment-mismatch",
          repo,
          expected: baseline.comment,
          actual: item.comment,
          ...item,
        });
      }
    }
  }

  return {
    violations,
    sharedRepos,
    rootUsesCount: rootUses.length,
    templateUsesCount: templateUses.length,
  };
}

export function checkSyncInfraDocs(
  readmeContent,
  expectedPatterns = SYNC_INFRA_PATTERNS,
) {
  return expectedPatterns.filter((pattern) => !readmeContent.includes(pattern));
}

export function checkCreateOrganizationContract({
  sharedContractsSource,
  sharedAuthSource,
  sharedI18nSource,
  apiAppSource,
  apiRouteSource,
  apiBootstrapSource,
  webServiceSource,
}) {
  const violations = [];
  const requireMatch = (layer, rule, source, pattern) => {
    if (!pattern.test(source)) {
      violations.push({ layer, rule });
    }
  };

  requireMatch(
    "shared/contracts",
    "create-org-input-schema",
    sharedContractsSource,
    /export const CreateOrganizationInputSchema\s*=\s*z\.object\(\{\s*name:\s*z\.string\(\)\.check\(z\.trim\(\),\s*z\.minLength\(1\),\s*z\.maxLength\(120\)\)/s,
  );
  requireMatch(
    "shared/auth",
    "membership-dto-schema",
    sharedAuthSource,
    /export const MembershipDTOSchema\s*=\s*z\.object\(\{[\s\S]*?organizationId:\s*z\.uuid\(\)[\s\S]*?organizationName:\s*z\.string\(\)\.check\(z\.minLength\(1\)\)[\s\S]*?role:\s*RoleDTOSchema/,
  );
  requireMatch(
    "shared/i18n",
    "org-name-required-key",
    sharedI18nSource,
    /nameRequired\s*:/,
  );
  requireMatch(
    "shared/i18n",
    "org-name-too-long-key",
    sharedI18nSource,
    /nameTooLong\s*:/,
  );
  requireMatch(
    "shared/i18n",
    "onboarding-error-fallback-key",
    sharedI18nSource,
    /errorFallback\s*:/,
  );

  requireMatch(
    "api/app",
    "mount-organizations-repository",
    apiAppSource,
    /app\.use\(['"]\/organizations['"],\s*injectRepository\)/,
  );
  requireMatch(
    "api/app",
    "mount-organizations-routes",
    apiAppSource,
    /app\.route\(['"]\/organizations['"],\s*organizationRoutes\)/,
  );
  requireMatch(
    "api/routes",
    "import-shared-input-schema",
    apiRouteSource,
    /import\s*\{[^}]*\bCreateOrganizationInputSchema\b[^}]*\}\s*from\s*['"]@starter\/shared\/contracts['"]/,
  );
  requireMatch(
    "api/routes",
    "post-root-with-require-principal",
    apiRouteSource,
    /organizationRoutes\.post\(['"]\/['"],\s*requirePrincipal\(\)/,
  );
  requireMatch(
    "api/routes",
    "safeparse-create-org-input",
    apiRouteSource,
    /CreateOrganizationInputSchema\.safeParse\(/,
  );
  requireMatch(
    "api/routes",
    "validation-max-120",
    apiRouteSource,
    /trimmedName\.length\s*>\s*120[\s\S]*?messages\.organization\.nameTooLong/,
  );
  requireMatch(
    "api/routes",
    "validation-empty-name",
    apiRouteSource,
    /trimmedName\.length\s*===\s*0[\s\S]*?messages\.organization\.nameRequired/,
  );
  requireMatch(
    "api/routes",
    "invalidate-principal-cache",
    apiRouteSource,
    /invalidatePrincipalCache\(principal\.user\.id\)/,
  );
  requireMatch(
    "api/routes",
    "return-membership-201",
    apiRouteSource,
    /return\s+c\.json\(created\.membership,\s*201\)/,
  );
  requireMatch(
    "api/repository",
    "bootstrap-membership-shape",
    apiBootstrapSource,
    /membership:\s*\{\s*organizationId:\s*organization\.id,\s*organizationName:\s*organization\.name,\s*role:\s*'owner'\s+as\s+const\s*,?\s*\}/s,
  );

  requireMatch(
    "web/service",
    "import-shared-membership-dto",
    webServiceSource,
    /import\s*\{[^}]*\bMembershipDTOSchema\b[^}]*\}\s*from\s*['"]@starter\/shared\/auth['"]/,
  );
  requireMatch(
    "web/service",
    "import-shared-input-schema",
    webServiceSource,
    /import\s*\{[^}]*\bCreateOrganizationInputSchema\b[^}]*\}\s*from\s*['"]@starter\/shared\/contracts['"]/,
  );
  requireMatch(
    "web/service",
    "response-schema-uses-membership-dto",
    webServiceSource,
    /export const CreateOrganizationResponseDTOSchema\s*=\s*MembershipDTOSchema/,
  );
  requireMatch(
    "web/service",
    "safeparse-create-org-input",
    webServiceSource,
    /CreateOrganizationInputSchema\.safeParse\(input\)/,
  );
  requireMatch(
    "web/service",
    "client-validation-max-120",
    webServiceSource,
    /rawName\.length\s*>\s*120[\s\S]*?messages\.organization\.nameTooLong/,
  );
  requireMatch(
    "web/service",
    "client-validation-empty-name",
    webServiceSource,
    /rawName\.length\s*===\s*0[\s\S]*?messages\.organization\.nameRequired/,
  );
  requireMatch(
    "web/service",
    "post-organizations-endpoint",
    webServiceSource,
    /url:\s*`\$\{getClientApiBaseUrl\(\)\}\/organizations`[\s\S]*?schema:\s*CreateOrganizationResponseDTOSchema[\s\S]*?method:\s*['"]POST['"][\s\S]*?credentials:\s*['"]include['"][\s\S]*?body:\s*JSON\.stringify\(parsed\.data\)/,
  );
  requireMatch(
    "web/service",
    "onboarding-error-fallback",
    webServiceSource,
    /fallbackErrorMessage:\s*getMessages\(appLocale\)\.onboarding\.errorFallback/,
  );

  return violations;
}

describe("Cross-layer contract checks", () => {
  describe("1. ADR 0008 Auth BFF Boundary", () => {
    it("ensures template/apps/web/.dev.vars and .dev.vars.example do not exist", () => {
      assert.equal(
        existsSync(join(ROOT, "template/apps/web/.dev.vars")),
        false,
        "template/apps/web/.dev.vars must not exist under ADR 0008",
      );
      assert.equal(
        existsSync(join(ROOT, "template/apps/web/.dev.vars.example")),
        false,
        "template/apps/web/.dev.vars.example must not exist under ADR 0008",
      );
    });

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
          path: "template/docs/adr/0008-api-worker-auth-bff.md",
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

  describe("2. bin/cli.mjs Template Target Existence", () => {
    it("verifies every applyEnvValues(join(targetDir, ...)) target exists in template/", () => {
      const cliSource = readFileSync(join(ROOT, "bin/cli.mjs"), "utf8");
      const { targets, missing } = findMissingTemplateTargets(
        cliSource,
        join(ROOT, "template"),
      );
      assert.ok(
        targets.length >= 3,
        `Expected at least 3 applyEnvValues targets, got ${targets.length}`,
      );
      assert.deepEqual(
        missing,
        [],
        `Missing template targets referenced by bin/cli.mjs: ${missing.join(", ")}`,
      );
    });

    it("flags a simulated missing applyEnvValues template target", () => {
      const syntheticCli = `
        applyEnvValues(join(targetDir, '.env.example'), allKeys, values, header)
        applyEnvValues(join(targetDir, 'apps/web/.dev.vars.example'), plain, values, header)
      `;
      const { targets, missing } = findMissingTemplateTargets(
        syntheticCli,
        new Set([".env.example"]),
      );
      assert.deepEqual(targets, [".env.example", "apps/web/.dev.vars.example"]);
      assert.deepEqual(missing, ["apps/web/.dev.vars.example"]);
    });
  });

  describe("3. Package Script Reference Parity", () => {
    it("verifies every script referenced in active docs exists in root or template package.json", () => {
      const validScripts = collectPackageScriptKeys(
        readFileSync(join(ROOT, "package.json"), "utf8"),
        readFileSync(join(ROOT, "template/package.json"), "utf8"),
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
        { scripts: { "lint:docs": "node scripts/lint-docs.mjs" } },
        { scripts: { dev: "bun run dev" } },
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

  describe("4. Root vs template/ Shared Workflow Equality & Action SHA Parity", () => {
    it("verifies byte-for-byte equality for shared workflows and setup-toolchain action", () => {
      const pairs = SHARED_WORKFLOW_PATHS.map((relPath) => ({
        relPath,
        rootContent: readFileSync(join(ROOT, relPath)),
        templateContent: readFileSync(join(ROOT, "template", relPath)),
      }));
      const diffs = checkSharedFileByteEquality(pairs);
      assert.deepEqual(
        diffs,
        [],
        `Shared workflow/action byte drift detected: ${JSON.stringify(diffs)}`,
      );
    });

    it("verifies all third-party uses: are 40-char lowercase SHAs and shared actions match SHA + # v... comment across trees", () => {
      const rootFiles = walkFiles(
        join(ROOT, ".github"),
        (p) => p.endsWith(".yml") || p.endsWith(".yaml"),
      ).map((p) => normalizePath(relative(ROOT, p)));
      const templateFiles = walkFiles(
        join(ROOT, "template/.github"),
        (p) => p.endsWith(".yml") || p.endsWith(".yaml"),
      ).map((p) => normalizePath(relative(ROOT, p)));

      const result = checkActionShaAndCommentParity(
        readEntries(ROOT, rootFiles),
        readEntries(ROOT, templateFiles),
      );

      assert.ok(result.rootUsesCount > 0 && result.templateUsesCount > 0);
      assert.ok(result.sharedRepos.includes("actions/checkout"));
      assert.deepEqual(
        result.violations,
        [],
        `Workflow action SHA/comment parity violations: ${JSON.stringify(result.violations, null, 2)}`,
      );
    });

    it("flags byte drift, unpinned/uppercase SHAs, and mismatched SHA or # v... comments in simulated workflows", () => {
      const byteDiffs = checkSharedFileByteEquality([
        {
          relPath: ".github/workflows/ci.yml",
          rootContent: "name: CI\n",
          templateContent: "name: CI \n",
        },
      ]);
      assert.equal(byteDiffs.length, 1);

      const { violations } = checkActionShaAndCommentParity(
        [
          {
            path: ".github/workflows/ci.yml",
            content: [
              "uses: ./.github/actions/setup-toolchain",
              "uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1",
              "uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0",
              "uses: dorny/paths-filter@v4",
            ].join("\n"),
          },
        ],
        [
          {
            path: "template/.github/workflows/ci.yml",
            content: [
              "uses: actions/checkout@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v7.0.1",
              "uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.1.0",
              "uses: actions/upload-artifact@CF430E030DDBB5B0ABF93D22962F4752F3646CD9 # v7.0.2",
            ].join("\n"),
          },
        ],
      );

      const rules = violations.map((v) => `${v.rule}:${v.repo}`);
      assert.ok(rules.includes("unpinned-or-invalid-sha:dorny/paths-filter"));
      assert.ok(
        rules.includes("unpinned-or-invalid-sha:actions/upload-artifact"),
      );
      assert.ok(rules.includes("shared-sha-mismatch:actions/checkout"));
      assert.ok(rules.includes("shared-comment-mismatch:actions/setup-node"));
    });
  });

  describe("5. sync-infra Documentation Parity", () => {
    it("verifies README.md documents all 7 sync-infra path patterns from collectInfraFiles()", () => {
      const readmeContent = readFileSync(join(ROOT, "README.md"), "utf8");
      const missing = checkSyncInfraDocs(readmeContent);
      assert.deepEqual(
        missing,
        [],
        `README.md is missing sync-infra patterns: ${missing.join(", ")}`,
      );

      const cliSource = readFileSync(join(ROOT, "bin/cli.mjs"), "utf8");
      for (const token of [
        "setup-",
        "lint-",
        ".githooks",
        "pre-commit",
        "dependabot.yml",
        "actions",
        "workflows",
      ]) {
        assert.ok(
          cliSource.includes(token),
          `Expected bin/cli.mjs collectInfraFiles() to reference ${token}`,
        );
      }
    });

    it("flags missing sync-infra patterns in simulated README content", () => {
      const incompleteReadme =
        "Synced files: scripts/setup-*.mjs, .githooks/pre-commit, .github/workflows/*.yml";
      const missing = checkSyncInfraDocs(incompleteReadme);
      assert.deepEqual(missing, [
        "scripts/lint-*.mjs",
        ".oxlintrc.json",
        ".github/dependabot.yml",
        ".github/actions/**",
      ]);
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

  describe("7. POST /organizations Cross-Layer Contract", () => {
    const readRepoInputs = () => ({
      sharedContractsSource: readFileSync(
        join(ROOT, "template/packages/shared/src/contracts.ts"),
        "utf8",
      ),
      sharedAuthSource: readFileSync(
        join(ROOT, "template/packages/shared/src/auth.ts"),
        "utf8",
      ),
      sharedI18nSource: readFileSync(
        join(ROOT, "template/packages/shared/src/i18n.ts"),
        "utf8",
      ),
      apiAppSource: readFileSync(
        join(ROOT, "template/apps/api/src/app.ts"),
        "utf8",
      ),
      apiRouteSource: readFileSync(
        join(ROOT, "template/apps/api/src/routes/organizations.ts"),
        "utf8",
      ),
      apiBootstrapSource: readFileSync(
        join(
          ROOT,
          "template/apps/api/src/repositories/organizations/bootstrapOrganization.ts",
        ),
        "utf8",
      ),
      webServiceSource: readFileSync(
        join(ROOT, "template/apps/web/src/services/organizations/index.ts"),
        "utf8",
      ),
    });

    it("verifies POST /organizations input, response DTO, route mount, and validation parity across @starter/shared, apps/api, and apps/web", () => {
      const violations = checkCreateOrganizationContract(readRepoInputs());
      assert.deepEqual(
        violations,
        [],
        `POST /organizations cross-layer contract violations: ${JSON.stringify(violations, null, 2)}`,
      );
    });

    it("flags contract drift when schema length, API status/route, or web response DTO diverges", () => {
      const base = readRepoInputs();
      const violations = checkCreateOrganizationContract({
        ...base,
        sharedContractsSource: base.sharedContractsSource.replace(
          "name: z.string().check(z.trim(), z.minLength(1), z.maxLength(120))",
          "name: z.string().check(z.trim(), z.minLength(1), z.maxLength(80))",
        ),
        apiRouteSource: base.apiRouteSource.replace(
          "c.json(created.membership, 201)",
          "c.json(created, 200)",
        ),
        webServiceSource: base.webServiceSource.replace(
          "export const CreateOrganizationResponseDTOSchema = MembershipDTOSchema",
          "export const CreateOrganizationResponseDTOSchema = z.object({})",
        ),
      });

      assert.deepEqual(violations, [
        { layer: "shared/contracts", rule: "create-org-input-schema" },
        { layer: "api/routes", rule: "return-membership-201" },
        { layer: "web/service", rule: "response-schema-uses-membership-dto" },
      ]);
    });
  });
});
