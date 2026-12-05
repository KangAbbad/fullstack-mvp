import assert from 'node:assert/strict'
import { execSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, describe, it } from 'node:test'

const ROOT = resolve(import.meta.dirname, '..')
const AGY_PLUGIN_DIR = join(ROOT, 'plugin')
const CURSOR_PLUGIN_DIR = join(ROOT, 'plugin-cursor')
const AGY_GUARD = join(AGY_PLUGIN_DIR, 'hooks', 'safety-guard.mjs')
const CURSOR_GUARD = join(CURSOR_PLUGIN_DIR, 'hooks', 'safety-guard.mjs')
const LOCAL_CURSOR_INSTALL = join(
  homedir(),
  '.cursor',
  'plugins',
  'local',
  'fullstack-mvp-kit-cursor',
)

const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', '.wrangler'])

function walkAllFiles(dir) {
  if (!existsSync(dir)) return []
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...walkAllFiles(full))
    } else if (entry.isFile()) {
      out.push(full)
    }
  }
  return out.sort()
}

function isTextFile(filePath) {
  return /\.(md|mdc|json|jsonc|mjs|js|ts|yml|yaml|svg|txt)$/i.test(filePath)
}

function scanDirectoryForPatterns(dir, rules, baseLabel) {
  const hits = []
  for (const file of walkAllFiles(dir)) {
    if (!isTextFile(file)) continue
    const content = readFileSync(file, 'utf8')
    const rel = `${baseLabel}/${file.slice(dir.length + 1)}`
    for (const rule of rules) {
      if (rule.regex.test(content)) {
        hits.push(`${rel} (${rule.label})`)
      }
    }
  }
  return hits
}

const CURSOR_ONLY_RULES = [
  { label: 'cursor-plugin', regex: /cursor-plugin/i },
  { label: '.cursor/', regex: /\.cursor\//i },
  { label: 'beforeShellExecution', regex: /\bbeforeShellExecution\b/i },
  { label: 'sessionStart', regex: /\bsessionStart\b/ },
  { label: 'AwaitShell', regex: /\bAwaitShell\b/i },
  { label: 'additional_context', regex: /\badditional_context\b/i },
]

const ANTIGRAVITY_ONLY_RULES = [
  { label: 'antigravity', regex: /antigravity/i },
  { label: '.gemini', regex: /\.gemini/i },
  { label: 'agy ', regex: /\bagy /i },
  { label: 'invoke_subagent', regex: /\binvoke_subagent\b/i },
  { label: 'swarm_pane', regex: /\bswarm_pane\b/i },
  { label: 'swarm_narrator', regex: /\bswarm_narrator\b/i },
  { label: 'swarm_wait', regex: /\bswarm_wait\b/i },
  { label: 'read_board', regex: /\bread_board\b/i },
  { label: 'ask_question', regex: /\bask_question\b/i },
  { label: 'PreToolUse', regex: /\bPreToolUse\b/ },
]

function runAntigravityGuard(commandLine, cwd) {
  const res = spawnSync(process.execPath, [AGY_GUARD], {
    input: JSON.stringify({
      cwd,
      toolCall: { name: 'run_command', args: { CommandLine: commandLine } },
    }),
    encoding: 'utf8',
  })
  assert.equal(res.status, 0, `Antigravity guard failed (${res.status}): ${res.stderr}`)
  const parsed = JSON.parse(res.stdout.trim())
  assert.ok(
    ['allow', 'deny', 'force_ask'].includes(parsed.decision),
    `Unexpected decision: ${res.stdout}`,
  )
  assert.equal(
    'permission' in parsed,
    false,
    'Antigravity guard must not emit Cursor permission key',
  )
  assert.equal(
    'user_message' in parsed,
    false,
    'Antigravity guard must not emit Cursor user_message key',
  )
  return parsed
}

function runCursorGuard(commandLine, cwd, { useToolInput = false } = {}) {
  const payload = useToolInput
    ? { cwd, tool_input: { command: commandLine } }
    : { cwd, command: commandLine }
  const res = spawnSync(process.execPath, [CURSOR_GUARD], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
  })
  assert.equal(res.status, 0, `Cursor guard failed (${res.status}): ${res.stderr}`)
  const parsed = JSON.parse(res.stdout.trim())
  assert.ok(
    ['allow', 'deny', 'ask'].includes(parsed.permission),
    `Unexpected permission: ${res.stdout}`,
  )
  assert.equal('decision' in parsed, false, 'Cursor guard must not emit Antigravity decision key')
  assert.equal('reason' in parsed, false, 'Cursor guard must not emit Antigravity reason key')
  return parsed
}

function initTempGitRepo(prefix, { createStaging = false, checkout = 'main' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  }
  execSync('git init -b main', { cwd: dir, stdio: 'ignore', env: gitEnv })
  execSync('git commit --allow-empty -m "init"', { cwd: dir, stdio: 'ignore', env: gitEnv })
  if (createStaging) {
    execSync('git branch staging', { cwd: dir, stdio: 'ignore', env: gitEnv })
  }
  if (checkout && checkout !== 'main') {
    execSync(`git checkout -q -b ${checkout}`, { cwd: dir, stdio: 'ignore', env: gitEnv })
  }
  return dir
}

describe('multi-editor plugin isolation & contract parity', () => {
  it('plugin/ contains zero Cursor-only tokens or paths', () => {
    const hits = scanDirectoryForPatterns(AGY_PLUGIN_DIR, CURSOR_ONLY_RULES, 'plugin')
    assert.deepEqual(hits, [], `Found Cursor-only tokens in plugin/: ${hits.join(', ')}`)
  })

  it('plugin-cursor/ contains zero Antigravity-only tokens or paths', () => {
    assert.ok(existsSync(CURSOR_PLUGIN_DIR), 'plugin-cursor/ directory must exist')
    const hits = scanDirectoryForPatterns(
      CURSOR_PLUGIN_DIR,
      ANTIGRAVITY_ONLY_RULES,
      'plugin-cursor',
    )
    assert.deepEqual(
      hits,
      [],
      `Found Antigravity-only tokens in plugin-cursor/: ${hits.join(', ')}`,
    )

    if (existsSync(LOCAL_CURSOR_INSTALL)) {
      const localHits = scanDirectoryForPatterns(
        LOCAL_CURSOR_INSTALL,
        ANTIGRAVITY_ONLY_RULES,
        '~/.cursor/plugins/local/fullstack-mvp-kit-cursor',
      )
      assert.deepEqual(
        localHits,
        [],
        `Found Antigravity-only tokens in local Cursor install: ${localHits.join(', ')}`,
      )
    }
  })

  it('maintains 4-way SemVer parity across package.json, release-please manifest, plugin.json, and .cursor-plugin/plugin.json', () => {
    const rootPkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
    const rpManifest = JSON.parse(readFileSync(join(ROOT, '.release-please-manifest.json'), 'utf8'))
    const agyManifest = JSON.parse(readFileSync(join(AGY_PLUGIN_DIR, 'plugin.json'), 'utf8'))
    const cursorManifest = JSON.parse(
      readFileSync(join(CURSOR_PLUGIN_DIR, '.cursor-plugin', 'plugin.json'), 'utf8'),
    )
    const rpConfig = JSON.parse(readFileSync(join(ROOT, 'release-please-config.json'), 'utf8'))

    const semverRe = /^\d+\.\d+\.\d+(-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
    const versions = {
      'package.json': rootPkg.version,
      '.release-please-manifest.json': rpManifest['.'],
      'plugin/plugin.json': agyManifest.version,
      'plugin-cursor/.cursor-plugin/plugin.json': cursorManifest.version,
    }

    for (const [label, ver] of Object.entries(versions)) {
      assert.match(String(ver), semverRe, `${label} must have a valid SemVer version`)
    }

    assert.equal(versions['.release-please-manifest.json'], versions['package.json'])
    assert.equal(versions['plugin/plugin.json'], versions['package.json'])
    assert.equal(versions['plugin-cursor/.cursor-plugin/plugin.json'], versions['package.json'])

    const extraPaths = (rpConfig.packages?.['.']?.['extra-files'] ?? []).map((entry) =>
      typeof entry === 'string' ? entry : entry.path,
    )
    assert.ok(
      extraPaths.includes('plugin/plugin.json'),
      'release-please-config.json must track plugin/plugin.json',
    )
    assert.ok(
      extraPaths.includes('plugin-cursor/.cursor-plugin/plugin.json'),
      'release-please-config.json must track plugin-cursor/.cursor-plugin/plugin.json',
    )
  })

  describe('safety-guard parity between Antigravity and Cursor hooks', () => {
    let repoWithStaging
    let repoMainOnly
    let featureRepo
    let stagingRepo

    before(() => {
      repoWithStaging = initTempGitRepo('iso-staging-', { createStaging: true })
      repoMainOnly = initTempGitRepo('iso-mainonly-', { createStaging: false })
      featureRepo = initTempGitRepo('iso-feat-', { createStaging: true, checkout: 'feat/test' })
      stagingRepo = mkdtempSync(join(tmpdir(), 'iso-stgco-'))
      const gitEnv = {
        ...process.env,
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@example.com',
      }
      execSync('git init -b main', { cwd: stagingRepo, stdio: 'ignore', env: gitEnv })
      execSync('git commit --allow-empty -m "init"', {
        cwd: stagingRepo,
        stdio: 'ignore',
        env: gitEnv,
      })
      execSync('git checkout -q -b staging', { cwd: stagingRepo, stdio: 'ignore', env: gitEnv })
    })

    after(() => {
      for (const dir of [repoWithStaging, repoMainOnly, featureRepo, stagingRepo]) {
        if (dir) rmSync(dir, { recursive: true, force: true })
      }
    })

    it('enforces identical allow/deny/ask decisions across all 8 safety rules', () => {
      const cases = [
        { cmd: 'git add -A', cwd: repoWithStaging, expectedAgy: 'deny', expectedCursor: 'deny' },
        { cmd: 'git add --all', cwd: repoWithStaging, expectedAgy: 'deny', expectedCursor: 'deny' },
        { cmd: 'git add .', cwd: repoWithStaging, expectedAgy: 'deny', expectedCursor: 'deny' },
        {
          cmd: `echo '"' && git add -A && echo '"'`,
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'echo "oops; git add -A',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'echo "$(git add -A)"',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git -C /tmp add -A',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git add package.json',
          cwd: repoWithStaging,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'echo "never run git add -A"',
          cwd: repoWithStaging,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'git commit --no-verify -m "wip"',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git commit -n -m "wip"',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git commit -m "docs: never pass --no-verify"',
          cwd: repoWithStaging,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'git branch -d main',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git branch -D staging',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git push origin --delete main',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git push origin :staging',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'gh api --method DELETE repos/owner/repo/git/refs/heads/main',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git branch -d feat/done',
          cwd: repoWithStaging,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'git push origin main',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        { cmd: 'git push', cwd: repoWithStaging, expectedAgy: 'deny', expectedCursor: 'deny' },
        {
          cmd: `git -C "${repoWithStaging}" push`,
          cwd: featureRepo,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'git push origin main',
          cwd: repoMainOnly,
          expectedAgy: 'force_ask',
          expectedCursor: 'ask',
        },
        {
          cmd: 'git push origin staging',
          cwd: repoWithStaging,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'gh pr create --base main',
          cwd: featureRepo,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'gh pr create --base main',
          cwd: stagingRepo,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'gh pr create --base main --head release-please--branches--main',
          cwd: featureRepo,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'gh pr merge --delete-branch',
          cwd: stagingRepo,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'gh pr merge --squash --delete-branch',
          cwd: featureRepo,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'gh auth switch -u other',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'gh auth status',
          cwd: repoWithStaging,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'wrangler deploy',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'npx wrangler secret put API_KEY',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'wrangler r2 bucket create my-bucket',
          cwd: repoWithStaging,
          expectedAgy: 'deny',
          expectedCursor: 'deny',
        },
        {
          cmd: 'wrangler deploy --profile prod',
          cwd: repoWithStaging,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
        {
          cmd: 'wrangler deploy --dry-run',
          cwd: repoWithStaging,
          expectedAgy: 'allow',
          expectedCursor: 'allow',
        },
      ]

      for (const tc of cases) {
        const agyOut = runAntigravityGuard(tc.cmd, tc.cwd)
        const cursorOut = runCursorGuard(tc.cmd, tc.cwd)
        const cursorToolInputOut = runCursorGuard(tc.cmd, tc.cwd, { useToolInput: true })

        assert.equal(agyOut.decision, tc.expectedAgy, `Antigravity mismatch for: ${tc.cmd}`)
        assert.equal(cursorOut.permission, tc.expectedCursor, `Cursor mismatch for: ${tc.cmd}`)
        assert.equal(
          cursorToolInputOut.permission,
          tc.expectedCursor,
          `Cursor tool_input mismatch for: ${tc.cmd}`,
        )
        if (tc.expectedCursor !== 'allow') {
          assert.ok(
            cursorOut.user_message?.length > 0,
            `Expected Cursor user_message for: ${tc.cmd}`,
          )
          assert.ok(
            cursorOut.agent_message?.length > 0,
            `Expected Cursor agent_message for: ${tc.cmd}`,
          )
        }
      }
    })
  })
})
