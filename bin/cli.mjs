#!/usr/bin/env node

import { execSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const TEMPLATE_DIR = resolve(__dirname, '../template');
const DEFAULT_SHADCN_PRESET = 'b3Z4MR346a';

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.jsonc',
  '.md',
  '.yml',
  '.yaml',
  '.toml',
  '.css',
  '.html',
  '.sql',
  '.svg',
  '.example',
  '.gitignore',
  '.editorconfig',
  '.prettierignore',
]);

function detectPackageManager() {
  const envPm = process.env.STARTER_PM?.trim().toLowerCase();
  if (envPm === 'bun' || envPm === 'pnpm' || envPm === 'npm') {
    return envPm;
  }
  const ua = process.env.npm_config_user_agent ?? '';
  if (ua.startsWith('pnpm/')) return 'pnpm';
  if (ua.startsWith('npm/')) return 'npm';
  if (ua.startsWith('bun/')) return 'bun';
  return 'bun';
}

function toSlug(input) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function toTitleCase(slug) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function isTextFile(filePath) {
  const base = basename(filePath);
  if (
    base === '.env.example' ||
    base === '.gitignore' ||
    base === '.editorconfig' ||
    base === '.prettierignore' ||
    base === '.node-version'
  ) {
    return true;
  }
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx === -1) return false;
  return TEXT_EXTENSIONS.has(base.slice(dotIdx).toLowerCase());
}

function walkFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    if (
      entry === 'node_modules' ||
      entry === '.git' ||
      entry === 'dist' ||
      entry === '.wrangler'
    ) {
      continue;
    }
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function replacePlaceholders(targetDir, replacements) {
  const files = walkFiles(targetDir);
  for (const file of files) {
    if (!isTextFile(file)) continue;
    let content = readFileSync(file, 'utf8');
    let changed = false;
    for (const [needle, value] of replacements) {
      if (content.includes(needle)) {
        content = content.split(needle).join(value);
        changed = true;
      }
    }
    if (changed) {
      writeFileSync(file, content, 'utf8');
    }
  }
}

function configurePackageManager(targetDir, slug, pm) {
  const rootPkgPath = join(targetDir, 'package.json');
  const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8'));

  if (pm === 'bun') {
    rootPkg.packageManager = 'bun@1.4.2';
    rootPkg.scripts = {
      dev: `bun run --parallel --filter '@${slug}/web' --filter '@${slug}/api' dev`,
      'dev:web': `bun run --filter '@${slug}/web' dev`,
      'dev:api': `bun run --filter '@${slug}/api' dev`,
      build: 'bun run --workspaces --if-present build',
      lint: 'oxlint .',
      'lint:fix': 'oxlint --fix .',
      'lint:tw': 'bun scripts/lint-tailwind.mjs',
      'lint:tw:fix': 'bun scripts/lint-tailwind.mjs --fix',
      format: 'prettier --write .',
      'format:check': 'prettier --check .',
      typecheck: 'bun run --workspaces --if-present typecheck',
      test: 'vitest run',
      'db:generate': `bun run --filter '@${slug}/api' db:generate`,
      'db:migrate': `bun run --filter '@${slug}/api' db:migrate`,
      'db:seed': `bun run --filter '@${slug}/api' db:seed`,
    };
  } else if (pm === 'pnpm') {
    delete rootPkg.packageManager;
    delete rootPkg.trustedDependencies;
    rootPkg.scripts = {
      dev: `pnpm -r --parallel --filter '@${slug}/web' --filter '@${slug}/api' dev`,
      'dev:web': `pnpm --filter '@${slug}/web' dev`,
      'dev:api': `pnpm --filter '@${slug}/api' dev`,
      build: 'pnpm -r --if-present build',
      lint: 'oxlint .',
      'lint:fix': 'oxlint --fix .',
      'lint:tw': 'node scripts/lint-tailwind.mjs',
      'lint:tw:fix': 'node scripts/lint-tailwind.mjs --fix',
      format: 'prettier --write .',
      'format:check': 'prettier --check .',
      typecheck: 'pnpm -r --if-present typecheck',
      test: 'vitest run',
      'db:generate': `pnpm --filter '@${slug}/api' db:generate`,
      'db:migrate': `pnpm --filter '@${slug}/api' db:migrate`,
      'db:seed': `pnpm --filter '@${slug}/api' db:seed`,
    };
    writeFileSync(
      join(targetDir, 'pnpm-workspace.yaml'),
      "packages:\n  - 'apps/*'\n  - 'packages/*'\n",
      'utf8',
    );
  } else {
    delete rootPkg.packageManager;
    delete rootPkg.trustedDependencies;
    rootPkg.devDependencies = {
      ...rootPkg.devDependencies,
      concurrently: '^9.1.2',
    };
    rootPkg.scripts = {
      dev: `concurrently -n web,api "npm run dev -w @${slug}/web" "npm run dev -w @${slug}/api"`,
      'dev:web': `npm run dev -w @${slug}/web`,
      'dev:api': `npm run dev -w @${slug}/api`,
      build: 'npm run build --workspaces --if-present',
      lint: 'oxlint .',
      'lint:fix': 'oxlint --fix .',
      'lint:tw': 'node scripts/lint-tailwind.mjs',
      'lint:tw:fix': 'node scripts/lint-tailwind.mjs --fix',
      format: 'prettier --write .',
      'format:check': 'prettier --check .',
      typecheck: 'npm run typecheck --workspaces --if-present',
      test: 'vitest run',
      'db:generate': `npm run db:generate -w @${slug}/api`,
      'db:migrate': `npm run db:migrate -w @${slug}/api`,
      'db:seed': `npm run db:seed -w @${slug}/api`,
    };
    for (const subPkgPath of [
      join(targetDir, 'apps/api/package.json'),
      join(targetDir, 'apps/web/package.json'),
    ]) {
      const subPkg = JSON.parse(readFileSync(subPkgPath, 'utf8'));
      if (subPkg.dependencies?.[`@${slug}/shared`] === 'workspace:*') {
        subPkg.dependencies[`@${slug}/shared`] = '*';
        writeFileSync(subPkgPath, `${JSON.stringify(subPkg, null, 2)}\n`, 'utf8');
      }
    }
  }

  writeFileSync(rootPkgPath, `${JSON.stringify(rootPkg, null, 2)}\n`, 'utf8');

  const workflowsDir = join(targetDir, '.github/workflows');
  if (existsSync(workflowsDir) && pm !== 'bun') {
    for (const file of readdirSync(workflowsDir)) {
      if (!file.endsWith('.yml')) continue;
      const wfPath = join(workflowsDir, file);
      let wf = readFileSync(wfPath, 'utf8');
      if (pm === 'pnpm') {
        wf = wf.replace(
          /- uses: oven-sh\/setup-bun@v2\n\s+with:\n\s+bun-version: [^\n]+/g,
          '- uses: pnpm/action-setup@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 24\n          cache: pnpm',
        );
        wf = wf.replaceAll('bun install --frozen-lockfile', 'pnpm install --frozen-lockfile');
        wf = wf.replaceAll('bun run ', 'pnpm run ');
        wf = wf.replaceAll('bunx ', 'pnpm exec ');
      } else if (pm === 'npm') {
        wf = wf.replace(
          /- uses: oven-sh\/setup-bun@v2\n\s+with:\n\s+bun-version: [^\n]+/g,
          '- uses: actions/setup-node@v4\n        with:\n          node-version: 24\n          cache: npm',
        );
        wf = wf.replaceAll('bun install --frozen-lockfile', 'npm ci');
        wf = wf.replaceAll('bun run ', 'npm run ');
        wf = wf.replaceAll('bunx ', 'npx ');
      }
      writeFileSync(wfPath, wf, 'utf8');
    }
  }
}

function generateMcpPlugin(targetDir, slug, stgRef, prodRef) {
  const pluginDir = join(targetDir, '.agents', 'plugins', `${slug}-infra`);
  mkdirSync(pluginDir, { recursive: true });

  const mcpServers = {
    [`cloudflare-${slug}`]: {
      url: 'https://mcp.cloudflare.com/mcp',
    },
  };

  if (stgRef) {
    mcpServers[`supabase-${slug}-stg`] = {
      url: `https://mcp.supabase.com/mcp?project_ref=${stgRef}`,
    };
  }
  if (prodRef) {
    mcpServers[`supabase-${slug}-prod`] = {
      url: `https://mcp.supabase.com/mcp?project_ref=${prodRef}`,
    };
  }

  writeFileSync(
    join(pluginDir, 'plugin.json'),
    `${JSON.stringify({ name: `${slug}-infra` }, null, 2)}\n`,
    'utf8',
  );
  writeFileSync(
    join(pluginDir, 'mcp_config.json'),
    `${JSON.stringify({ mcpServers }, null, 2)}\n`,
    'utf8',
  );

  return Object.keys(mcpServers);
}

async function main() {
  const args = process.argv.slice(2)
  const nonInteractive =
    args.includes('--yes') ||
    args.includes('-y') ||
    process.env.CI === 'true' ||
    process.env.CI === '1' ||
    process.env.STARTER_NON_INTERACTIVE === '1'
  const argDir = args.find((arg) => !arg.startsWith('-'))?.trim()
  const isTTY = !nonInteractive && Boolean(process.stdin.isTTY && process.stdout.isTTY)
  const rl = isTTY ? createInterface({ input: process.stdin, output: process.stdout }) : null

  async function ask(question, fallback = '') {
    if (!rl) return fallback;
    const answer = (await rl.question(question)).trim();
    return answer || fallback;
  }

  try {
    const rawTarget = argDir || (await ask('  ? Project directory name: '));
    if (!rawTarget) {
      console.error('Error: Please provide a target directory name.');
      process.exit(1);
    }

    const targetDir = resolve(process.cwd(), rawTarget);
    const slug = toSlug(basename(targetDir));
    if (!slug) {
      console.error('Error: Invalid project name.');
      process.exit(1);
    }
    const projectName = toTitleCase(slug);

    if (existsSync(targetDir) && readdirSync(targetDir).length > 0) {
      console.error(`Error: Target directory "${rawTarget}" already exists and is not empty.`);
      process.exit(1);
    }

    console.log('');
    console.log('fullstack-mvp-starter');
    console.log(`  → Initializing project "${slug}" (@${slug}/*)`);
    console.log('');

    const detectedPm = detectPackageManager();
    const pmInput = (
      process.env.STARTER_PM ||
      (await ask(`  ? Package manager (bun / pnpm / npm) [${detectedPm}]: `, detectedPm))
    ).toLowerCase();
    const pm = pmInput === 'pnpm' || pmInput === 'npm' ? pmInput : 'bun';

    const preset =
      process.env.SHADCN_PRESET?.trim() ||
      (await ask(
        `  ? Custom shadcn/ui preset code [${DEFAULT_SHADCN_PRESET}]: `,
        DEFAULT_SHADCN_PRESET,
      ));

    const stgRef =
      process.env.SUPABASE_STG_REF?.trim() ||
      (await ask('  ? Supabase Staging project_ref (Enter to skip): ', ''));
    const prodRef =
      process.env.SUPABASE_PROD_REF?.trim() ||
      (await ask('  ? Supabase Production project_ref (Enter to skip): ', ''));

    rl?.close();

    mkdirSync(targetDir, { recursive: true });
    cpSync(TEMPLATE_DIR, targetDir, {
      recursive: true,
      filter: (src) => {
        const name = basename(src);
        return (
          name !== 'node_modules' &&
          name !== '.git' &&
          name !== 'dist' &&
          name !== '.wrangler' &&
          name !== 'bun.lock' &&
          name !== 'pnpm-lock.yaml' &&
          name !== 'package-lock.json'
        );
      },
    });

    replacePlaceholders(targetDir, [
      ['starter-app', slug],
      ['__PROJECT_NAME__', projectName],
      ['@starter/', `@${slug}/`],
      ['__SHADCN_PRESET__', preset],
      ['__PACKAGE_MANAGER__', pm],
      ['__SUPABASE_STG_REF__', stgRef || 'REPLACE_WITH_STG_PROJECT_REF'],
      ['__SUPABASE_PROD_REF__', prodRef || 'REPLACE_WITH_PROD_PROJECT_REF'],
    ]);

    configurePackageManager(targetDir, slug, pm);
    const mcpNames = generateMcpPlugin(targetDir, slug, stgRef, prodRef);

    console.log('');
    console.log(`  ✓ Package manager configured (${pm})`);
    console.log(`  ✓ Workspace scope renamed (@starter/* → @${slug}/*)`);
    console.log(`  ✓ Cloudflare Workers & R2 placeholders configured (${slug}-web, ${slug}-api)`);
    console.log(
      '  ✓ Environment templates generated (.env.example, apps/web/.env.example, apps/api/.env.example)',
    );
    console.log(`  ✓ Shadcn preset configured (${preset})`);
    console.log('  ✓ Bundled .agents/rules/ & .agents/skills/ (including antislop & mvp-bootstrap)');
    console.log(`  ✓ Generated repo-scoped MCP plugin (.agents/plugins/${slug}-infra/mcp_config.json)`);
    for (const name of mcpNames) {
      console.log(`    - ${name}`);
    }
    if (!stgRef) {
      console.log(`    - supabase-${slug}-stg (skipped — add project_ref later)`);
    }
    if (!prodRef) {
      console.log(`    - supabase-${slug}-prod (skipped — add project_ref later)`);
    }

    if (process.env.STARTER_SKIP_INSTALL !== '1') {
      console.log('');
      console.log(`  → Installing dependencies with ${pm}...`);
      execSync(`${pm} install`, { cwd: targetDir, stdio: 'inherit' });
      console.log(`  ✓ Dependencies installed with ${pm}`);

      if (preset !== DEFAULT_SHADCN_PRESET) {
        try {
          console.log(`  → Applying custom shadcn/ui preset (${preset})...`);
          const dlx = pm === 'bun' ? 'bunx' : pm === 'pnpm' ? 'pnpm dlx' : 'npx';
          execSync(`${dlx} shadcn@latest apply ${preset} --only theme`, {
            cwd: join(targetDir, 'apps/web'),
            stdio: 'inherit',
          });
          console.log(`  ✓ Applied custom shadcn/ui preset (${preset})`);
        } catch {
          console.log(
            `  ! Could not auto-apply shadcn preset "${preset}" now. Run it manually in apps/web later.`,
          );
        }
      }
    } else {
      console.log('  - Skipped dependency installation (STARTER_SKIP_INSTALL=1)');
    }

    try {
      execSync('git init -b staging', { cwd: targetDir, stdio: 'ignore' });
      console.log('  ✓ Initialized git repository (branch: staging)');
    } catch {
      console.log('  - Skipped git init (git not available)');
    }

    // Remove unused template placeholder dir if present
    const legacySetup = join(targetDir, 'scripts/setup.mjs');
    if (existsSync(legacySetup)) {
      rmSync(legacySetup, { force: true });
    }

    console.log('');
    console.log('! Action Required — MCP OAuth Login');
    console.log('  Before starting your first Antigravity session in this folder:');
    console.log('  1. Open Antigravity → Additional Options (...) → MCP Servers / Plugins');
    console.log('  2. Click "Connect / Sign in" once for:');
    for (const name of mcpNames) {
      console.log(`     - ${name}`);
    }

    console.log('');
    console.log('Next Steps');
    console.log(`  1. cd ${rawTarget}`);
    console.log('  2. Open this folder in Antigravity and complete the MCP OAuth login above');
    console.log('  3. Paste the starter prompt below to begin:');
    console.log('');
    console.log('  ┌──────────────────────────────────────────────────────────────────────┐');
    console.log('  │ Ide aplikasi:                                                        │');
    console.log('  │ <Tulis deskripsi singkat masalah, pengguna utama, dan fitur inti>    │');
    console.log('  │                                                                      │');
    console.log(`  │ Package manager: ${pm.padEnd(52)}│`);
    console.log(`  │ MCP tersedia: ${mcpNames.join(', ').slice(0, 55).padEnd(55)}│`);
    console.log(`  │ Shadcn preset: ${preset.padEnd(54)}│`);
    console.log('  └──────────────────────────────────────────────────────────────────────┘');
    console.log('');
  } finally {
    rl?.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
