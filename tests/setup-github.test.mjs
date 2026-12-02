import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { describe, it } from 'node:test'

import {
  buildSshHostAlias,
  buildSshKeyPath,
  buildSshRemoteUrl,
  FULL_ACCESS_SCOPES,
  getMissingScopes,
  inspectGithubSetupState,
  parseGhAuthStatus,
  parseGitRemoteRepo,
  upsertSshConfigBlock,
} from '../template/scripts/setup-github.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const SCRIPT_PATH = join(ROOT, 'template', 'scripts', 'setup-github.mjs')

const SAMPLE_MULTI_ACCOUNT_STATUS = `github.com
  ✓ Logged in to github.com account alice-dev (keyring)
  - Active account: false
  - Git operations protocol: https
  - Token scopes: 'gist', 'read:org', 'repo'

  ✓ Logged in to github.com account bob-work (keyring)
  - Active account: true
  - Git operations protocol: ssh
  - Token scopes: 'admin:public_key', 'delete_repo', 'gist', 'project', 'read:org', 'repo', 'workflow'
`

describe('template/scripts/setup-github.mjs', () => {
  it('passes Node.js syntax check', () => {
    const res = spawnSync(process.execPath, ['--check', SCRIPT_PATH], { encoding: 'utf8' })
    assert.equal(res.status, 0, res.stderr)
  })

  it('parses multi-account gh auth status output accurately', () => {
    const accounts = parseGhAuthStatus(SAMPLE_MULTI_ACCOUNT_STATUS)
    assert.equal(accounts.length, 2)

    assert.equal(accounts[0].username, 'alice-dev')
    assert.equal(accounts[0].active, false)
    assert.equal(accounts[0].protocol, 'https')
    assert.deepEqual(accounts[0].scopes, ['gist', 'read:org', 'repo'])

    assert.equal(accounts[1].username, 'bob-work')
    assert.equal(accounts[1].active, true)
    assert.equal(accounts[1].protocol, 'ssh')
    assert.deepEqual(getMissingScopes(accounts[1].scopes), [])
  })

  it('detects missing full-access scopes', () => {
    const missing = getMissingScopes(['repo', 'read:org'], FULL_ACCESS_SCOPES)
    assert.deepEqual(missing, ['workflow', 'gist', 'project', 'admin:public_key', 'delete_repo'])
  })

  it('builds default and multi-account SSH host aliases and key paths', () => {
    assert.equal(buildSshHostAlias('Bob.Work', false), 'github.com')
    assert.equal(buildSshHostAlias('Bob.Work', true), 'github.com-bob-work')

    assert.equal(buildSshKeyPath('/Users/demo', 'Bob.Work', false), '/Users/demo/.ssh/id_ed25519')
    assert.equal(
      buildSshKeyPath('/Users/demo', 'Bob.Work', true),
      '/Users/demo/.ssh/id_ed25519_bob-work'
    )
  })

  it('upserts SSH config blocks idempotently without clobbering existing hosts', () => {
    const initial = [
      'Host work-bastion',
      '  HostName 10.0.0.5',
      '  User ubuntu',
      '',
    ].join('\n')

    const first = upsertSshConfigBlock(initial, {
      hostAlias: 'github.com-bob-work',
      identityFile: '/Users/demo/.ssh/id_ed25519_bob-work',
      isMac: true,
    })

    assert.match(first, /Host work-bastion/)
    assert.match(first, /# >>> setup-github:github\.com-bob-work/)
    assert.match(first, /Host github\.com-bob-work/)
    assert.match(first, /UseKeychain yes/)

    // Re-running upsert replaces the same block instead of duplicating it
    const second = upsertSshConfigBlock(first, {
      hostAlias: 'github.com-bob-work',
      identityFile: '/Users/demo/.ssh/id_ed25519_bob-work-v2',
      isMac: false,
    })

    const matches = second.match(/Host github\.com-bob-work/g) || []
    assert.equal(matches.length, 1)
    assert.match(second, /id_ed25519_bob-work-v2/)
    assert.doesNotMatch(second, /UseKeychain yes/)
  })

  it('parses SSH, aliased SSH, and HTTPS GitHub remote URLs', () => {
    assert.deepEqual(parseGitRemoteRepo('git@github.com:KangAbbad/demo-app.git'), {
      hostAlias: 'github.com',
      owner: 'KangAbbad',
      repo: 'demo-app',
      protocol: 'ssh',
    })
    assert.deepEqual(parseGitRemoteRepo('git@github.com-bob-work:bob-work/demo-app.git'), {
      hostAlias: 'github.com-bob-work',
      owner: 'bob-work',
      repo: 'demo-app',
      protocol: 'ssh',
    })
    assert.deepEqual(parseGitRemoteRepo('https://github.com/KangAbbad/demo-app.git'), {
      hostAlias: 'github.com',
      owner: 'KangAbbad',
      repo: 'demo-app',
      protocol: 'https',
    })
    assert.equal(
      buildSshRemoteUrl({ hostAlias: 'github.com-bob-work', owner: 'bob-work', repo: 'demo-app' }),
      'git@github.com-bob-work:bob-work/demo-app.git'
    )
  })

  it('inspectGithubSetupState reports ok, missing scopes, and owner mismatch warnings', () => {
    const allOk = inspectGithubSetupState({
      ghStatusOutput: SAMPLE_MULTI_ACCOUNT_STATUS,
      remoteUrl: 'git@github.com-bob-work:bob-work/my-app.git',
    })
    assert.ok(allOk.every((item) => item.status === 'ok'))

    const limitedStatus = `github.com
  ✓ Logged in to github.com account alice-dev (keyring)
  - Active account: true
  - Git operations protocol: ssh
  - Token scopes: 'repo'
`
    const warned = inspectGithubSetupState({
      ghStatusOutput: limitedStatus,
      remoteUrl: 'https://github.com/other-owner/my-app.git',
    })
    assert.equal(warned.find((i) => i.area === 'gh scopes')?.status, 'warn')
    assert.equal(warned.find((i) => i.area === 'git origin')?.status, 'warn')
    assert.equal(warned.find((i) => i.area === 'account/owner match')?.status, 'warn')
  })
})
