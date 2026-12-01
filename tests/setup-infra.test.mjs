import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'

import {
  buildPostgresPoolerUri,
  extractHyperdriveId,
  extractWranglerConfigMeta,
  findExistingHyperdriveId,
  inspectSetupState,
  mergeEnvContent,
  parseEnvContent,
  parseSupabaseStatusOutput,
  patchWranglerHyperdriveId,
} from '../template/scripts/setup-infra.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const SCRIPT_PATH = join(ROOT, 'template', 'scripts', 'setup-infra.mjs')
const tempDirs = []

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

describe('template/scripts/setup-infra.mjs', () => {
  after(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('passes Node.js syntax check', () => {
    const res = spawnSync(process.execPath, ['--check', SCRIPT_PATH], { encoding: 'utf8' })
    assert.equal(res.status, 0, res.stderr)
  })

  it('URL-encodes special characters in DB password when overriding [YOUR-PASSWORD]', () => {
    const { uri, portWarning } = buildPostgresPoolerUri({
      rawUri:
        'postgresql://postgres.abc123:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
      password: 'p@ss#w%rd?/&:123',
    })
    assert.equal(portWarning, null)
    assert.equal(
      uri,
      'postgresql://postgres.abc123:p%40ss%23w%25rd%3F%2F%26%3A123@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres'
    )
  })

  it('warns when transaction pooler port 6543 is provided', () => {
    const { uri, portWarning } = buildPostgresPoolerUri({
      rawUri:
        'postgresql://postgres.abc123:secret@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres',
    })
    assert.match(uri, /:6543\/postgres$/)
    assert.ok(portWarning)
    assert.match(portWarning, /5432/)
  })

  it('merges env updates while preserving comments and unrelated custom keys', () => {
    const existing = [
      '# Custom header',
      'ENVIRONMENT=staging',
      'DATABASE_URL=old-url',
      'CUSTOM_THIRD_PARTY_TOKEN=keep-me-123',
      '',
    ].join('\n')

    const merged = mergeEnvContent(existing, {
      DATABASE_URL: 'postgresql://new-url',
      SUPABASE_URL: 'https://demo.supabase.co',
    })
    const parsed = parseEnvContent(merged)

    assert.equal(parsed.ENVIRONMENT, 'staging')
    assert.equal(parsed.DATABASE_URL, 'postgresql://new-url')
    assert.equal(parsed.SUPABASE_URL, 'https://demo.supabase.co')
    assert.equal(parsed.CUSTOM_THIRD_PARTY_TOKEN, 'keep-me-123')
    assert.match(merged, /# Custom header/)
  })

  it('extracts Hyperdrive ID from JSON and CLI text outputs', () => {
    const sampleId = '0123456789abcdef0123456789abcdef'
    assert.equal(extractHyperdriveId(JSON.stringify({ id: sampleId })), sampleId)
    assert.equal(
      extractHyperdriveId(
        `Created new Hyperdrive config\n  id: ${sampleId}\n  name: demo-db\n`
      ),
      sampleId
    )
    assert.equal(
      findExistingHyperdriveId(
        `│ ${sampleId} │ demo-db │ aws-0-ap-southeast-1.pooler.supabase.com │`,
        'demo-db'
      ),
      sampleId
    )
  })

  it('patches Hyperdrive ID in wrangler.jsonc without breaking JSONC structure', () => {
    const sampleId = 'fedcba9876543210fedcba9876543210'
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
}`

    const patched = patchWranglerHyperdriveId(wrangler, sampleId)
    assert.match(patched, /\/\/ Keep comment/)
    assert.match(patched, new RegExp(`"id": "${sampleId}"`))
    assert.doesNotMatch(patched, /REPLACE_WITH_HYPERDRIVE_ID/)

    const meta = extractWranglerConfigMeta(patched)
    assert.equal(meta.workerName, 'demo-api')
    assert.equal(meta.hyperdriveId, sampleId)
    assert.deepEqual(meta.buckets, ['demo-uploads', 'demo-uploads-staging'])
  })

  it('parses supabase status -o env output for Local + Docker mode', () => {
    const parsed = parseSupabaseStatusOutput(
      'API_URL="http://127.0.0.1:3762"\nDB_URL="postgresql://postgres:postgres@127.0.0.1:3763/postgres"\nPUBLISHABLE_KEY="sb_publishable_local_123"\n'
    )
    assert.equal(parsed.apiUrl, 'http://127.0.0.1:3762')
    assert.equal(parsed.dbUrl, 'postgresql://postgres:postgres@127.0.0.1:3763/postgres')
    assert.equal(parsed.publishableKey, 'sb_publishable_local_123')
  })

  it('inspectSetupState reports status without ever leaking secret values', () => {
    const dir = makeTempDir('setup-check-')
    mkdirSync(join(dir, 'apps/web'), { recursive: true })
    mkdirSync(join(dir, 'apps/api'), { recursive: true })

    const superSecret = 'SUPER_SECRET_DB_PASS_999'
    writeFileSync(
      join(dir, 'apps/web/.env.local'),
      'VITE_API_URL=http://localhost:3761\nVITE_SUPABASE_URL=https://demo.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_123\n'
    )
    const apiEnv = [
      'ENVIRONMENT=staging',
      'SUPABASE_URL=https://demo.supabase.co',
      `DATABASE_URL=postgresql://postgres.demo:${superSecret}@aws-0.pooler.supabase.com:5432/postgres`,
      `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://postgres.demo:${superSecret}@aws-0.pooler.supabase.com:5432/postgres`,
    ].join('\n')
    writeFileSync(join(dir, 'apps/api/.dev.vars'), apiEnv)
    writeFileSync(join(dir, 'apps/api/.env.local'), apiEnv)
    writeFileSync(
      join(dir, 'apps/api/wrangler.jsonc'),
      '{"name":"demo-api","hyperdrive":[{"binding":"HYPERDRIVE","id":"0123456789abcdef0123456789abcdef"}]}'
    )

    const checks = inspectSetupState(dir)
    assert.equal(checks.length, 4)
    assert.ok(checks.every((c) => c.status === 'ok'))
    assert.doesNotMatch(JSON.stringify(checks), new RegExp(superSecret))

    const cliCheck = spawnSync(process.execPath, [SCRIPT_PATH, 'check'], {
      cwd: dir,
      encoding: 'utf8',
    })
    assert.equal(cliCheck.status, 0, cliCheck.stderr)
    assert.doesNotMatch(cliCheck.stdout, new RegExp(superSecret))
  })
})
