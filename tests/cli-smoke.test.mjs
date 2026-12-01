import assert from 'node:assert/strict'
import { execSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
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
  })
})
