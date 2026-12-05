import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it, vi } from 'vitest'
import { createDatabasePrincipalLookup } from '../auth/jwt'
import type { Database } from './client'
import { createDrizzleRepository } from './drizzle-repository'
import { applyRlsContext, runAsOwner, withRlsContext } from './rls'

const userId = '5a0e1a3c-8d41-4f55-9b5f-0b7f4d6d6a11'
const dialect = new PgDialect()

type Recorded = { text: string; params: unknown[] }

function createRecordingDb(overrides?: { query?: unknown }) {
  const statementList: Recorded[] = []
  const events: string[] = []
  const tx = {
    execute: vi.fn(async (statement: Parameters<typeof dialect.sqlToQuery>[0]) => {
      const rendered = dialect.sqlToQuery(statement)
      statementList.push({ text: rendered.sql, params: rendered.params })
      events.push(rendered.sql)
      return []
    }),
    query: overrides?.query ?? {},
  }
  const db = {
    transaction: vi.fn(async (callback: (executor: typeof tx) => Promise<unknown>) => {
      events.push('BEGIN')
      try {
        const result = await callback(tx)
        events.push('COMMIT')
        return result
      } catch (error) {
        events.push('ROLLBACK')
        throw error
      }
    }),
  }
  return { db: db as unknown as Database, statementList, events, tx }
}

describe('withRlsContext', () => {
  it('sets transaction-local JWT claims and the authenticated role before running fn', async () => {
    const { db, statementList, events } = createRecordingDb()

    const result = await withRlsContext(db, { userId }, async () => {
      events.push('FN')
      return 'ok'
    })

    expect(result).toBe('ok')
    expect(statementList).toHaveLength(2)
    expect(statementList[0]?.text).toContain("set_config('request.jwt.claims'")
    expect(statementList[0]?.text).toContain(
      "json_build_object('sub', $1::text, 'role', 'authenticated')",
    )
    expect(statementList[0]?.text).toMatch(/, true\)$/)
    expect(statementList[0]?.params).toEqual([userId])
    expect(statementList[1]?.text).toBe("SET LOCAL role = 'authenticated'")
    expect(events[0]).toBe('BEGIN')
    expect(events.indexOf('FN')).toBeGreaterThan(events.indexOf("SET LOCAL role = 'authenticated'"))
    expect(events.at(-1)).toBe('COMMIT')
  })

  it('rolls back and rethrows when fn fails', async () => {
    const { db, events } = createRecordingDb()
    await expect(
      withRlsContext(db, { userId }, async () => {
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')
    expect(events.at(-1)).toBe('ROLLBACK')
  })

  it('refuses to run without an authenticated principal and never opens a transaction', async () => {
    const { db } = createRecordingDb()
    await expect(withRlsContext(db, { userId: '' }, async () => 'x')).rejects.toThrow(
      /authenticated principal/,
    )
    await expect(applyRlsContext({ execute: vi.fn() }, { userId: '  ' })).rejects.toThrow(
      /authenticated principal/,
    )
    expect(db.transaction).not.toHaveBeenCalled()
  })
})

describe('runAsOwner', () => {
  it('drops to the session owner for one step and restores the authenticated role', async () => {
    const { db, events } = createRecordingDb()

    await withRlsContext(db, { userId }, async (tx) => {
      await runAsOwner(tx, async () => {
        events.push('OWNER_STEP')
      })
      events.push('RLS_STEP')
    })

    const ownerIndex = events.indexOf('OWNER_STEP')
    expect(events[ownerIndex - 1]).toBe('RESET ROLE')
    expect(events[ownerIndex + 1]).toBe("SET LOCAL role = 'authenticated'")
    expect(events.indexOf('RLS_STEP')).toBeGreaterThan(ownerIndex + 1)
  })

  it('does not restore the role when the owner step fails (transaction rolls back)', async () => {
    const { db, events } = createRecordingDb()
    await expect(
      withRlsContext(db, { userId }, (tx) =>
        runAsOwner(tx, async () => {
          throw new Error('owner failure')
        }),
      ),
    ).rejects.toThrow('owner failure')
    expect(events.at(-1)).toBe('ROLLBACK')
  })
})

describe('repository RLS routing', () => {
  it('runs organization-scoped reads inside withRlsContext as the resolved principal', async () => {
    const { db, statementList } = createRecordingDb({
      query: { memberships: { findMany: async () => [] } },
    })
    const repository = createDrizzleRepository(db, () => ({ userId }))

    await expect(repository.listMembers('org-1')).resolves.toEqual([])

    expect(db.transaction).toHaveBeenCalledTimes(1)
    expect(statementList.map((entry) => entry.text)).toEqual([
      expect.stringContaining('request.jwt.claims'),
      "SET LOCAL role = 'authenticated'",
    ])
    expect(statementList[0]?.params).toEqual([userId])
  })

  it('rejects scoped access when no principal is available', async () => {
    const { db } = createRecordingDb()
    const repository = createDrizzleRepository(db, () => null)
    await expect(repository.listMembers('org-1')).rejects.toThrow(/principal required/)
    await expect(repository.getUserAvatar(userId)).rejects.toThrow(/principal required/)
    expect(db.transaction).not.toHaveBeenCalled()
  })

  it('loads the principal inside withRlsContext', async () => {
    const { db, statementList } = createRecordingDb({
      query: {
        users: { findFirst: async () => null },
        memberships: { findMany: async () => [] },
      },
    })

    await expect(createDatabasePrincipalLookup(db)({ userId })).resolves.toBeNull()

    expect(statementList.map((entry) => entry.text)).toEqual([
      expect.stringContaining('request.jwt.claims'),
      "SET LOCAL role = 'authenticated'",
    ])
  })
})
