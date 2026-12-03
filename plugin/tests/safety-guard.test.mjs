import assert from 'node:assert/strict'
import { execSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, describe, it } from 'node:test'

const ROOT = resolve(import.meta.dirname, '..')
const HOOK_SCRIPT = join(ROOT, 'hooks', 'safety-guard.mjs')

function runHook(commandLine, { cwd = ROOT, toolName = 'run_command' } = {}) {
  const payload = JSON.stringify({
    cwd,
    toolCall: {
      name: toolName,
      args: { CommandLine: commandLine },
    },
  })

  const res = spawnSync(process.execPath, [HOOK_SCRIPT], {
    input: payload,
    encoding: 'utf8',
  })

  assert.equal(res.status, 0, `Hook exited with ${res.status}: ${res.stderr}`)
  return JSON.parse(res.stdout.trim())
}

function initTempGitRepo(prefix, { createStaging = false } = {}) {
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
  return dir
}

describe('hooks/safety-guard.mjs', () => {
  let repoWithStaging
  let repoMainOnly

  before(() => {
    repoWithStaging = initTempGitRepo('fmk-with-staging-', { createStaging: true })
    repoMainOnly = initTempGitRepo('fmk-main-only-', { createStaging: false })
  })

  after(() => {
    if (repoWithStaging) rmSync(repoWithStaging, { recursive: true, force: true })
    if (repoMainOnly) rmSync(repoMainOnly, { recursive: true, force: true })
  })

  describe('git add guard', () => {
    it('denies git add -A', () => {
      assert.equal(runHook('git add -A').decision, 'deny')
    })

    it('denies git add --all', () => {
      assert.equal(runHook('git add --all').decision, 'deny')
    })

    it('denies git add .', () => {
      assert.equal(runHook('git add .').decision, 'deny')
    })

    it('denies chained git add .', () => {
      assert.equal(runHook('git add . && git status').decision, 'deny')
    })

    it('allows explicit file paths', () => {
      assert.equal(runHook('git add plugin.json hooks.json').decision, 'allow')
    })

    it('allows git add -u', () => {
      assert.equal(runHook('git add -u').decision, 'allow')
    })

    it('ignores bulk git add inside quoted text', () => {
      assert.equal(runHook('echo "never run git add -A"').decision, 'allow')
    })
  })

  describe('git commit hook-bypass guard', () => {
    it('denies git commit --no-verify', () => {
      assert.equal(runHook('git commit --no-verify -m "wip"').decision, 'deny')
    })

    it('denies git commit -n', () => {
      assert.equal(runHook('git commit -n -m "wip"').decision, 'deny')
    })

    it('allows normal git commit', () => {
      assert.equal(runHook('git commit -m "feat: add tests"').decision, 'allow')
    })

    it('allows commit messages that mention --no-verify inside quotes', () => {
      assert.equal(runHook('git commit -m "docs: explain why --no-verify is blocked"').decision, 'allow')
    })
  })

  describe('git push to main guard', () => {
    it('denies direct git push origin main when staging branch exists', () => {
      assert.equal(runHook('git push origin main', { cwd: repoWithStaging }).decision, 'deny')
    })

    it('denies git push origin HEAD:main when staging branch exists', () => {
      assert.equal(runHook('git push origin HEAD:main', { cwd: repoWithStaging }).decision, 'deny')
    })

    it('denies git push -u origin main when staging branch exists', () => {
      assert.equal(runHook('git push -u origin main', { cwd: repoWithStaging }).decision, 'deny')
    })

    it('returns force_ask on single-branch repo without staging', () => {
      assert.equal(runHook('git push origin main', { cwd: repoMainOnly }).decision, 'force_ask')
    })

    it('allows git push origin staging', () => {
      assert.equal(runHook('git push origin staging', { cwd: repoWithStaging }).decision, 'allow')
    })

    it('allows git push to feature branch', () => {
      assert.equal(runHook('git push -u origin feat/ci-and-test-suite', { cwd: repoWithStaging }).decision, 'allow')
    })
  })

  describe('protected branch deletion guard (main & staging)', () => {
    it('denies deleting local main or staging branches', () => {
      assert.equal(runHook('git branch -d main', { cwd: repoWithStaging }).decision, 'deny')
      assert.equal(runHook('git branch -D staging', { cwd: repoWithStaging }).decision, 'deny')
      assert.equal(runHook('git branch --delete staging', { cwd: repoWithStaging }).decision, 'deny')
    })

    it('denies deleting remote main or staging via git push', () => {
      assert.equal(runHook('git push origin --delete main', { cwd: repoWithStaging }).decision, 'deny')
      assert.equal(runHook('git push origin --delete staging', { cwd: repoWithStaging }).decision, 'deny')
      assert.equal(runHook('git push origin -d staging', { cwd: repoWithStaging }).decision, 'deny')
      assert.equal(runHook('git push origin :staging', { cwd: repoWithStaging }).decision, 'deny')
      assert.equal(runHook('git push origin :refs/heads/main', { cwd: repoWithStaging }).decision, 'deny')
    })

    it('denies deleting main or staging via gh api DELETE', () => {
      assert.equal(
        runHook('gh api --method DELETE repos/owner/repo/git/refs/heads/staging').decision,
        'deny'
      )
      assert.equal(
        runHook('gh api -X DELETE repos/owner/repo/git/refs/heads/main').decision,
        'deny'
      )
    })

    it('allows deleting feature branches locally and remotely', () => {
      assert.equal(runHook('git branch -d feat/my-feature', { cwd: repoWithStaging }).decision, 'allow')
      assert.equal(runHook('git push origin --delete feat/my-feature', { cwd: repoWithStaging }).decision, 'allow')
    })
  })

  describe('wrangler mutating commands guard', () => {
    it('denies unprofiled wrangler deploy', () => {
      assert.equal(runHook('wrangler deploy').decision, 'deny')
    })

    it('denies unprofiled wrangler secret put', () => {
      assert.equal(runHook('npx wrangler secret put API_KEY').decision, 'deny')
    })

    it('denies unprofiled wrangler r2 bucket create', () => {
      assert.equal(runHook('wrangler r2 bucket create my-bucket').decision, 'deny')
    })

    it('denies unprofiled wrangler d1 execute', () => {
      assert.equal(runHook('wrangler d1 execute app-db --remote').decision, 'deny')
    })

    it('denies unprofiled wrangler hyperdrive update', () => {
      assert.equal(runHook('wrangler hyperdrive update cfg-123').decision, 'deny')
    })

    it('denies unprofiled wrangler kv namespace delete', () => {
      assert.equal(runHook('wrangler kv namespace delete --namespace-id=abc').decision, 'deny')
    })

    it('allows wrangler deploy with --profile <name>', () => {
      assert.equal(runHook('wrangler deploy --profile prod').decision, 'allow')
    })

    it('allows wrangler deploy with --profile=<name>', () => {
      assert.equal(runHook('wrangler deploy --profile=staging').decision, 'allow')
    })

    it('allows wrangler deploy with --dry-run', () => {
      assert.equal(runHook('wrangler deploy --dry-run').decision, 'allow')
    })

    it('allows non-mutating wrangler whoami', () => {
      assert.equal(runHook('wrangler whoami').decision, 'allow')
    })
  })

  describe('edge cases', () => {
    it('allows non-run_command tool calls', () => {
      assert.equal(runHook('git add -A', { toolName: 'read_file' }).decision, 'allow')
    })

    it('allows empty stdin gracefully', () => {
      const res = spawnSync(process.execPath, [HOOK_SCRIPT], { input: '', encoding: 'utf8' })
      assert.equal(res.status, 0)
      assert.equal(JSON.parse(res.stdout.trim()).decision, 'allow')
    })
  })
})
