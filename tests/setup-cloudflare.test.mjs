import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { describe, it } from 'node:test'

import {
  inspectCloudflareSetupState,
  parseWranglerAuthList,
  parseWranglerWhoami,
  sanitizeProfileName,
} from '../template/scripts/setup-cloudflare.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const SCRIPT_PATH = join(ROOT, 'template', 'scripts', 'setup-cloudflare.mjs')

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
`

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
`

describe('template/scripts/setup-cloudflare.mjs', () => {
  it('passes Node.js syntax check', () => {
    const res = spawnSync(process.execPath, ['--check', SCRIPT_PATH], { encoding: 'utf8' })
    assert.equal(res.status, 0, res.stderr)
  })

  it('sanitizes profile names into lowercase kebab-case', () => {
    assert.equal(sanitizeProfileName('  Manatek Prod_01! '), 'manatek-prod-01')
    assert.equal(sanitizeProfileName('---'), '')
  })

  it('parses wrangler auth list table and bullet outputs', () => {
    const fromTable = parseWranglerAuthList(SAMPLE_AUTH_LIST_TABLE)
    assert.deepEqual(fromTable, [
      { name: 'babehwash-laundry', active: false },
      { name: 'manatek', active: true },
    ])

    const fromBullets = parseWranglerAuthList('- default\n- client-a (active)\n')
    assert.deepEqual(fromBullets, [
      { name: 'default', active: false },
      { name: 'client-a', active: true },
    ])

    assert.deepEqual(parseWranglerAuthList('No auth profiles found.'), [])
  })

  it('parses wrangler whoami authenticated and unauthenticated outputs', () => {
    const ok = parseWranglerWhoami(SAMPLE_WHOAMI_OK)
    assert.equal(ok.authenticated, true)
    assert.equal(ok.email, 'dev@example.com')
    assert.deepEqual(ok.accounts, [
      { name: 'Manatek Cloud', id: '0123456789abcdef0123456789abcdef' },
      { name: 'Personal Account', id: 'fedcba9876543210fedcba9876543210' },
    ])

    const unauth = parseWranglerWhoami(
      'You are not authenticated. Please run `wrangler login`.'
    )
    assert.equal(unauth.authenticated, false)
    assert.deepEqual(unauth.accounts, [])
  })

  it('inspectCloudflareSetupState reports ok, missing auth, and placeholder warnings', () => {
    const allOk = inspectCloudflareSetupState({
      whoamiOutput: SAMPLE_WHOAMI_OK,
      authListOutput: SAMPLE_AUTH_LIST_TABLE,
      wranglerConfigContent:
        '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"0123456789abcdef0123456789abcdef"}]}',
    })
    assert.ok(allOk.every((i) => i.status === 'ok'))

    const warned = inspectCloudflareSetupState({
      whoamiOutput: 'You are not authenticated.',
      authListOutput: '',
      wranglerConfigContent:
        '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"REPLACE_WITH_HYPERDRIVE_ID"}]}',
    })
    assert.equal(warned.find((i) => i.area === 'wrangler auth')?.status, 'missing')
    assert.equal(warned.find((i) => i.area === 'auth profiles')?.status, 'warn')
    assert.equal(warned.find((i) => i.area === 'apps/api/wrangler.jsonc')?.status, 'warn')
  })
})
