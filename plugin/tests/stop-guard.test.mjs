import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { evaluateStop, getChangedFiles } from '../hooks/stop-guard.mjs'

describe('hooks/stop-guard.mjs', () => {
  it('forces continuation when apps/web/src/ changed without a 3-step UAT checklist', () => {
    const res = evaluateStop(
      { terminationReason: 'NO_TOOL_CALL', continuationActive: false },
      {
        changedFiles: ['apps/web/src/routes/orders.tsx'],
        lastAssistantText: 'Sudah selesai memperbarui halaman orders.',
      },
    )
    assert.equal(res.decision, 'continue')
    assert.match(res.reason, /User Acceptance Checklist/i)
  })

  it('allows stop when apps/web/src/ changed and response includes a 3-step UAT checklist', () => {
    const res = evaluateStop(
      { terminationReason: 'NO_TOOL_CALL', continuationActive: false },
      {
        changedFiles: ['apps/web/src/routes/orders.tsx'],
        lastAssistantText: [
          'Halaman orders siap dicoba.',
          '',
          'User Acceptance Checklist:',
          '1. Buka halaman Orders di browser.',
          '2. Klik tombol Tambah Pesanan dan isi form.',
          '3. Pastikan pesanan baru muncul di daftar.',
        ].join('\n'),
      },
    )
    assert.deepEqual(res, {})
  })

  it('forces continuation when core architecture files changed without ADR evaluation', () => {
    const res = evaluateStop(
      { terminationReason: 'NO_TOOL_CALL', continuationActive: false },
      {
        changedFiles: ['apps/api/src/db/schema.ts'],
        lastAssistantText: 'Schema diperbarui.',
      },
    )
    assert.equal(res.decision, 'continue')
    assert.match(res.reason, /ADR/i)
  })

  it('allows stop when core architecture changed alongside docs/adr/ or ADR reference', () => {
    const withAdrFile = evaluateStop(
      { terminationReason: 'NO_TOOL_CALL', continuationActive: false },
      {
        changedFiles: ['apps/api/src/db/schema.ts', 'docs/adr/0009-orders.md'],
        lastAssistantText: 'Schema dan ADR sudah dicatat.',
      },
    )
    assert.deepEqual(withAdrFile, {})

    const withAdrMention = evaluateStop(
      { terminationReason: 'NO_TOOL_CALL', continuationActive: false },
      {
        changedFiles: ['apps/api/src/middleware/auth.ts'],
        lastAssistantText: 'Middleware auth disesuaikan sambil mempertahankan invariant ADR 0003.',
      },
    )
    assert.deepEqual(withAdrMention, {})
  })

  it('always allows stop when continuationActive is true or terminationReason is not NO_TOOL_CALL', () => {
    const alreadyContinued = evaluateStop(
      { terminationReason: 'NO_TOOL_CALL', continuationActive: true },
      {
        changedFiles: ['apps/web/src/routes/orders.tsx', 'apps/api/src/db/schema.ts'],
        lastAssistantText: 'Belum ada checklist maupun ADR.',
      },
    )
    assert.deepEqual(alreadyContinued, {})

    const errored = evaluateStop(
      { terminationReason: 'ERROR', continuationActive: false },
      {
        changedFiles: ['apps/web/src/routes/orders.tsx'],
        lastAssistantText: '',
      },
    )
    assert.deepEqual(errored, {})
  })

  it('degrades safely in non-git, missing, or non-template greenfield projects', () => {
    const nonGitDir = mkdtempSync(join(tmpdir(), 'fmk-stop-nongit-'))
    try {
      assert.deepEqual(getChangedFiles(nonGitDir), [])
      assert.deepEqual(getChangedFiles(join(nonGitDir, 'missing')), [])
      assert.deepEqual(getChangedFiles(''), [])
    } finally {
      rmSync(nonGitDir, { recursive: true, force: true })
    }

    const greenfieldRes = evaluateStop(
      { terminationReason: 'NO_TOOL_CALL', continuationActive: false },
      {
        changedFiles: ['src/index.ts', 'backend/app.py', 'README.md'],
        lastAssistantText: 'Updated server entrypoint and README.',
      },
    )
    assert.deepEqual(greenfieldRes, {})
  })
})
