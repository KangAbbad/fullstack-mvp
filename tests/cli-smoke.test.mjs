import assert from 'node:assert/strict'
import { execSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'

const ROOT = resolve(import.meta.dirname, '..')
const CLI_PATH = join(ROOT, 'bin', 'cli.mjs')
const tempDirs = []

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

describe('bin/cli.mjs syntax and scaffolding smoke tests', () => {
  after(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('passes Node.js syntax check', () => {
    const res = spawnSync(process.execPath, ['--check', CLI_PATH], { encoding: 'utf8' })
    assert.equal(res.status, 0, res.stderr)
  })

  it('scaffolds a clean bun project with F-S-M ports, lean .agents/, and git staging branch', () => {
    const work = makeTempDir('fms-bun-')
    const targetDir = join(work, 'demo-laundry')

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, targetDir, '--yes', '--no-global-mcp', '--pm', 'bun'],
      {
        cwd: work,
        env: { ...process.env, STARTER_SKIP_INSTALL: '1' },
        encoding: 'utf8',
      }
    )

    assert.equal(res.status, 0, `CLI exited ${res.status}:\n${res.stdout}\n${res.stderr}`)

    const rootPkg = JSON.parse(readFileSync(join(targetDir, 'package.json'), 'utf8'))
    assert.equal(rootPkg.name, 'demo-laundry')
    for (const scriptName of [
      'test:e2e',
      'setup:staging',
      'setup:prod',
      'setup:check',
      'setup:github',
      'setup:cloudflare',
    ]) {
      assert.ok(rootPkg.scripts?.[scriptName], `Expected script "${scriptName}" in bun package.json`)
    }

    const readme = readFileSync(join(targetDir, 'README.md'), 'utf8')
    assert.match(readme, /^# Demo Laundry$/m)
    assert.doesNotMatch(readme, /\*\*PROJECT_NAME\*\*|__PROJECT_NAME__/)

    const envSetupDoc = readFileSync(join(targetDir, 'docs/ENVIRONMENT_SETUP.md'), 'utf8')
    assert.match(envSetupDoc, /^# Environment Setup SOP — Demo Laundry$/m)
    assert.doesNotMatch(envSetupDoc, /\*\*PROJECT_NAME\*\*|__PROJECT_NAME__/)

    const apiPkg = JSON.parse(readFileSync(join(targetDir, 'apps/api/package.json'), 'utf8'))
    assert.equal(apiPkg.name, '@demo-laundry/api')
    assert.match(apiPkg.scripts.dev, /--port 3761\b/)
    assert.match(apiPkg.scripts.dev, /--inspector-port 3769\b/)

    const viteConfig = readFileSync(join(targetDir, 'apps/web/vite.config.ts'), 'utf8')
    assert.match(viteConfig, /port:\s*3760\b/)

    const supabaseToml = readFileSync(join(targetDir, 'supabase/config.toml'), 'utf8')
    assert.match(supabaseToml, /port\s*=\s*3762\b/)
    assert.match(supabaseToml, /port\s*=\s*3763\b/)
    assert.match(supabaseToml, /port\s*=\s*3764\b/)
    assert.match(supabaseToml, /http:\/\/localhost:3760/)

    // Lean .agents/ structure delegating rules/skills/hooks to fullstack-mvp-kit plugin
    assert.ok(existsSync(join(targetDir, '.agents/rules/project-context.md')))
    assert.ok(existsSync(join(targetDir, '.agents/mcp_config.example.json')))
    assert.equal(existsSync(join(targetDir, '.agents/skills')), false)
    assert.equal(existsSync(join(targetDir, '.agents/hooks.json')), false)

    const mcpExample = JSON.parse(
      readFileSync(join(targetDir, '.agents/mcp_config.example.json'), 'utf8')
    )
    assert.equal(
      mcpExample.mcpServers['cloudflare-demo-laundry']?.serverUrl,
      'https://mcp.cloudflare.com/mcp'
    )

    // Per-project isolated cookie & storage namespaces (zero legacy brand leakage)
    const sessionCookie = readFileSync(join(targetDir, 'apps/web/src/lib/session-cookie.ts'), 'utf8')
    assert.match(sessionCookie, /'demo_laundry_session'/)
    assert.match(sessionCookie, /'demo_laundry_org'/)

    const sessionFile = readFileSync(join(targetDir, 'apps/web/src/lib/session.ts'), 'utf8')
    assert.match(sessionFile, /'demo-laundry\.auth\.session'/)

    const branch = execSync('git symbolic-ref --short HEAD', {
      cwd: targetDir,
      encoding: 'utf8',
    }).trim()
    assert.equal(branch, 'staging')
  })

  it('contains zero leftover reference-project brand identifiers in bin/ and template/', () => {
    const forbidden = /\bmanatek\b|FinanceRepository|--wise-|#163300|#9fe870/i
    const violations = []
    const ignoreDirs = new Set(['node_modules', '.git', 'dist', '.wrangler'])

    function scan(dir) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (ignoreDirs.has(entry.name)) continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) {
          scan(full)
        } else if (/\.(ts|tsx|js|mjs|cjs|json|jsonc|md|yml|yaml|toml|sql|css|html|example)$/i.test(entry.name)) {
          const content = readFileSync(full, 'utf8')
          if (forbidden.test(content)) {
            violations.push(full.slice(ROOT.length + 1))
          }
        }
      }
    }

    scan(join(ROOT, 'bin'))
    scan(join(ROOT, 'template'))
    assert.deepEqual(violations, [], `Found forbidden reference-project identifiers in: ${violations.join(', ')}`)
  })

  it('rewrites CI workflow when --pm pnpm is selected', () => {
    const work = makeTempDir('fms-pnpm-')
    const targetDir = join(work, 'demo-pnpm')

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, targetDir, '--yes', '--no-global-mcp', '--pm', 'pnpm'],
      {
        cwd: work,
        env: { ...process.env, STARTER_SKIP_INSTALL: '1' },
        encoding: 'utf8',
      }
    )

    assert.equal(res.status, 0, `CLI exited ${res.status}:\n${res.stdout}\n${res.stderr}`)
    const ciYml = readFileSync(join(targetDir, '.github/workflows/ci.yml'), 'utf8')
    assert.match(ciYml, /pnpm\/action-setup@v4/)
    assert.match(ciYml, /cache:\s*pnpm/)
    assert.doesNotMatch(ciYml, /setup-bun/)
    assert.match(ciYml, /pnpm run lint/)

    const pnpmPkg = JSON.parse(readFileSync(join(targetDir, 'package.json'), 'utf8'))
    assert.ok(pnpmPkg.scripts?.['setup:staging'])
    assert.ok(pnpmPkg.scripts?.['test:e2e'])
  })

  it('rewrites CI workflow when --pm npm is selected', () => {
    const work = makeTempDir('fms-npm-')
    const targetDir = join(work, 'demo-npm')

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, targetDir, '--yes', '--no-global-mcp', '--pm', 'npm'],
      {
        cwd: work,
        env: { ...process.env, STARTER_SKIP_INSTALL: '1' },
        encoding: 'utf8',
      }
    )

    assert.equal(res.status, 0, `CLI exited ${res.status}:\n${res.stdout}\n${res.stderr}`)
    const ciYml = readFileSync(join(targetDir, '.github/workflows/ci.yml'), 'utf8')
    assert.match(ciYml, /cache:\s*npm/)
    assert.doesNotMatch(ciYml, /setup-bun/)
    assert.match(ciYml, /npm ci/)
    assert.match(ciYml, /npm run lint/)

    const npmPkg = JSON.parse(readFileSync(join(targetDir, 'package.json'), 'utf8'))
    assert.ok(npmPkg.scripts?.['setup:staging'])
    assert.ok(npmPkg.scripts?.['test:e2e'])
  })

  function createStubAgyBin(binDir) {
    const agyPath = join(binDir, 'agy')
    writeFileSync(
      agyPath,
      [
        '#!/bin/sh',
        'echo "$*" >> "$AGY_LOG_FILE"',
        'if [ "$1" = "plugin" ] && [ "$2" = "install" ]; then',
        '  mkdir -p "$HOME/.gemini/config/plugins"',
        '  case "$3" in',
        '    */plugin)',
        '      mkdir -p "$HOME/.gemini/config/plugins/fullstack-mvp-kit"',
        '      ;;',
        '    https://github.com/miqdadbadjuber/anti-slop)',
        '      mkdir -p "$HOME/.gemini/config/plugins/antislop"',
        '      ;;',
        '  esac',
        'fi',
        'exit 0',
        '',
      ].join('\n'),
      { mode: 0o755 }
    )
    return agyPath
  }

  it('auto-installs both required Antigravity plugins when missing and agy is in PATH', () => {
    const work = makeTempDir('fms-plugin-install-')
    const tempHome = makeTempDir('fms-home-')
    const stubBin = makeTempDir('fms-bin-')
    const logFile = join(work, 'agy.log')
    const targetDir = join(work, 'demo-plugins')

    createStubAgyBin(stubBin)

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, targetDir, '--yes', '--no-global-mcp', '--pm', 'bun'],
      {
        cwd: work,
        env: {
          ...process.env,
          HOME: tempHome,
          PATH: `${stubBin}${delimiter}${process.env.PATH || ''}`,
          AGY_LOG_FILE: logFile,
          STARTER_SKIP_INSTALL: '1',
          STARTER_FORCE_PLUGIN_INSTALL: '1',
        },
        encoding: 'utf8',
      }
    )

    assert.equal(res.status, 0, `CLI exited ${res.status}:\n${res.stdout}\n${res.stderr}`)
    const invocations = readFileSync(logFile, 'utf8').trim().split('\n')
    assert.deepEqual(invocations, [
      `plugin install ${join(ROOT, 'plugin')}`,
      'plugin install https://github.com/miqdadbadjuber/anti-slop',
    ])
    assert.ok(existsSync(join(tempHome, '.gemini', 'config', 'plugins', 'fullstack-mvp-kit')))
    assert.ok(existsSync(join(tempHome, '.gemini', 'config', 'plugins', 'antislop')))
    assert.match(res.stdout, /Antigravity plugin installed \(fullstack-mvp-kit \(includes tactile-design\)\)/)
    assert.match(res.stdout, /Antigravity plugin installed \(antislop\)/)
    assert.doesNotMatch(res.stdout, /Action Required — Install Required Antigravity Plugins/)
  })

  it('skips agy plugin install and reports both detected when plugins already exist', () => {
    const work = makeTempDir('fms-plugin-present-')
    const tempHome = makeTempDir('fms-home-')
    const stubBin = makeTempDir('fms-bin-')
    const logFile = join(work, 'agy.log')
    const targetDir = join(work, 'demo-plugins-present')

    mkdirSync(join(tempHome, '.gemini', 'config', 'plugins', 'fullstack-mvp-kit'), { recursive: true })
    mkdirSync(join(tempHome, '.gemini', 'config', 'plugins', 'antislop'), { recursive: true })
    createStubAgyBin(stubBin)

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, targetDir, '--yes', '--no-global-mcp', '--pm', 'bun'],
      {
        cwd: work,
        env: {
          ...process.env,
          HOME: tempHome,
          PATH: `${stubBin}${delimiter}${process.env.PATH || ''}`,
          AGY_LOG_FILE: logFile,
          STARTER_SKIP_INSTALL: '1',
          STARTER_FORCE_PLUGIN_INSTALL: '1',
        },
        encoding: 'utf8',
      }
    )

    assert.equal(res.status, 0, `CLI exited ${res.status}:\n${res.stdout}\n${res.stderr}`)
    assert.equal(existsSync(logFile), false, 'agy should not be invoked when both plugins exist')
    assert.match(res.stdout, /Antigravity plugin detected \(fullstack-mvp-kit \(includes tactile-design\)\)/)
    assert.match(res.stdout, /Antigravity plugin detected \(antislop\)/)
    assert.doesNotMatch(res.stdout, /Action Required — Install Required Antigravity Plugins/)
  })

  it('exits 0 and prints Action Required with both plugin URLs when agy is missing from PATH', () => {
    const work = makeTempDir('fms-plugin-missing-agy-')
    const tempHome = makeTempDir('fms-home-')
    const targetDir = join(work, 'demo-missing-agy')
    const pathWithoutAgy = (process.env.PATH || '')
      .split(delimiter)
      .filter((dir) => dir && !existsSync(join(dir, 'agy')))
      .join(delimiter)

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, targetDir, '--yes', '--no-global-mcp', '--pm', 'bun'],
      {
        cwd: work,
        env: {
          ...process.env,
          HOME: tempHome,
          PATH: pathWithoutAgy,
          STARTER_SKIP_INSTALL: '1',
          STARTER_FORCE_PLUGIN_INSTALL: '1',
        },
        encoding: 'utf8',
      }
    )

    assert.equal(res.status, 0, `CLI exited ${res.status}:\n${res.stdout}\n${res.stderr}`)
    assert.match(res.stdout, /Action Required/)
    assert.ok(
      res.stdout.includes('agy plugin install https://github.com/KangAbbad/fullstack-mvp/tree/main/plugin'),
      `Expected fullstack-mvp-kit install URL in stdout:\n${res.stdout}`
    )
    assert.ok(
      res.stdout.includes('agy plugin install https://github.com/miqdadbadjuber/anti-slop'),
      `Expected antislop install URL in stdout:\n${res.stdout}`
    )
  })

  it('defaults to locale=id and type=dashboard when preset flags are omitted', () => {
    const work = makeTempDir('fms-preset-default-')
    const targetDir = join(work, 'demo-default-preset')

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, targetDir, '--yes', '--no-global-mcp', '--pm', 'bun'],
      {
        cwd: work,
        env: { ...process.env, STARTER_SKIP_INSTALL: '1' },
        encoding: 'utf8',
      }
    )

    assert.equal(res.status, 0, `CLI exited ${res.status}:\n${res.stdout}\n${res.stderr}`)

    const rootEnv = readFileSync(join(targetDir, '.env.example'), 'utf8')
    assert.match(rootEnv, /^VITE_APP_LOCALE=id-ID$/m)
    assert.match(rootEnv, /^VITE_APP_TIMEZONE=Asia\/Jakarta$/m)
    assert.match(rootEnv, /^APP_LOCALE=id-ID$/m)
    assert.match(rootEnv, /^APP_TIMEZONE=Asia\/Jakarta$/m)

    const webEnv = readFileSync(join(targetDir, 'apps/web/.env.example'), 'utf8')
    assert.match(webEnv, /^VITE_APP_LOCALE=id-ID$/m)
    assert.match(webEnv, /^VITE_APP_TIMEZONE=Asia\/Jakarta$/m)

    const apiEnv = readFileSync(join(targetDir, 'apps/api/.env.example'), 'utf8')
    assert.match(apiEnv, /^APP_LOCALE=id-ID$/m)
    assert.match(apiEnv, /^APP_TIMEZONE=Asia\/Jakarta$/m)

    const projectContext = readFileSync(join(targetDir, '.agents/rules/project-context.md'), 'utf8')
    assert.match(projectContext, /`type=dashboard`, `locale=id` \(`id-ID`, `Asia\/Jakarta`\)/)

    assert.match(res.stdout, /Starter preset configured \(type: dashboard, locale: id → id-ID \/ Asia\/Jakarta\)/)
    assert.match(res.stdout, /Tipe starter: dashboard \| Locale: id \(id-ID, Asia\/Jakarta\)/)
  })

  it('applies --locale en and --type saas to env templates, project context, and starter prompt', () => {
    const work = makeTempDir('fms-preset-en-saas-')
    const targetDir = join(work, 'demo-en-saas')

    const res = spawnSync(
      process.execPath,
      [CLI_PATH, targetDir, '--yes', '--no-global-mcp', '--pm', 'bun', '--locale', 'en', '--type=saas'],
      {
        cwd: work,
        env: { ...process.env, STARTER_SKIP_INSTALL: '1' },
        encoding: 'utf8',
      }
    )

    assert.equal(res.status, 0, `CLI exited ${res.status}:\n${res.stdout}\n${res.stderr}`)

    const rootEnv = readFileSync(join(targetDir, '.env.example'), 'utf8')
    assert.match(rootEnv, /^VITE_APP_LOCALE=en-US$/m)
    assert.match(rootEnv, /^VITE_APP_TIMEZONE=UTC$/m)
    assert.match(rootEnv, /^APP_LOCALE=en-US$/m)
    assert.match(rootEnv, /^APP_TIMEZONE=UTC$/m)

    const webEnv = readFileSync(join(targetDir, 'apps/web/.env.example'), 'utf8')
    assert.match(webEnv, /^VITE_APP_LOCALE=en-US$/m)
    assert.match(webEnv, /^VITE_APP_TIMEZONE=UTC$/m)

    const apiEnv = readFileSync(join(targetDir, 'apps/api/.env.example'), 'utf8')
    assert.match(apiEnv, /^APP_LOCALE=en-US$/m)
    assert.match(apiEnv, /^APP_TIMEZONE=UTC$/m)

    const projectContext = readFileSync(join(targetDir, '.agents/rules/project-context.md'), 'utf8')
    assert.match(projectContext, /`type=saas`, `locale=en` \(`en-US`, `UTC`\)/)

    assert.match(res.stdout, /Starter preset configured \(type: saas, locale: en → en-US \/ UTC\)/)
    assert.match(res.stdout, /Tipe starter: saas \| Locale: en \(en-US, UTC\)/)
  })

  it('rejects unsupported --locale and --type values with exit code 1', () => {
    const work = makeTempDir('fms-preset-invalid-')

    const badLocale = spawnSync(
      process.execPath,
      [CLI_PATH, join(work, 'bad-locale'), '--yes', '--no-global-mcp', '--locale', 'fr'],
      { cwd: work, env: { ...process.env, STARTER_SKIP_INSTALL: '1' }, encoding: 'utf8' }
    )
    assert.equal(badLocale.status, 1)
    assert.match(badLocale.stderr, /Unsupported locale "fr"/)

    const badType = spawnSync(
      process.execPath,
      [CLI_PATH, join(work, 'bad-type'), '--yes', '--no-global-mcp', '--type', 'blog'],
      { cwd: work, env: { ...process.env, STARTER_SKIP_INSTALL: '1' }, encoding: 'utf8' }
    )
    assert.equal(badType.status, 1)
    assert.match(badType.stderr, /Unsupported starter type "blog"/)
  })

  it('prints usage and all supported flags on --help and -h', () => {
    for (const flag of ['--help', '-h']) {
      const res = spawnSync(process.execPath, [CLI_PATH, flag], { encoding: 'utf8' })
      assert.equal(res.status, 0, `${flag} exited ${res.status}:\n${res.stderr}`)
      assert.match(res.stdout, /--pm <bun\|pnpm\|npm>/)
      assert.match(res.stdout, /--locale <id\|en>/)
      assert.match(res.stdout, /--type <dashboard\|saas\|minimal>/)
      assert.match(res.stdout, /-y, --yes/)
      assert.match(res.stdout, /--no-global-mcp/)
      assert.match(res.stdout, /-h, --help/)
    }
  })
})
