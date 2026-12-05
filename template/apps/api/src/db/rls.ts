import { sql } from 'drizzle-orm'
import type { Database } from './client'

/** Identity under which PostgreSQL Row-Level Security policies are evaluated (`auth.uid()`). */
export type RlsPrincipal = {
  userId: string
}

/** Transaction handle handed to repository code running inside `withRlsContext`. */
export type RlsExecutor = Parameters<Parameters<Database['transaction']>[0]>[0]

function assertPrincipal(
  principal: RlsPrincipal | null | undefined,
): asserts principal is RlsPrincipal {
  if (!principal?.userId || principal.userId.trim().length === 0) {
    throw new Error('withRlsContext requires an authenticated principal userId')
  }
}

/**
 * Scopes the current transaction to an authenticated Supabase user.
 *
 * `set_config(..., true)` and `SET LOCAL` are transaction-local, so the claims and the
 * `authenticated` role disappear on commit or rollback and never leak across pooled connections.
 */
export async function applyRlsContext(
  tx: Pick<RlsExecutor, 'execute'>,
  principal: RlsPrincipal,
): Promise<void> {
  assertPrincipal(principal)
  await tx.execute(
    sql`SELECT set_config('request.jwt.claims', json_build_object('sub', ${principal.userId}::text, 'role', 'authenticated')::text, true)`,
  )
  await tx.execute(sql`SET LOCAL role = 'authenticated'`)
}

/**
 * Runs `fn` inside a transaction where PostgreSQL enforces RLS as `principal`.
 * Every user-scoped or organization-scoped Drizzle query must go through this helper.
 */
export async function withRlsContext<T>(
  db: Database,
  principal: RlsPrincipal,
  fn: (tx: RlsExecutor) => Promise<T>,
): Promise<T> {
  assertPrincipal(principal)
  return db.transaction(async (tx) => {
    await applyRlsContext(tx, principal)
    return fn(tx)
  })
}

/**
 * Temporarily leaves the `authenticated` role to run a privileged owner step, then restores it.
 *
 * Strictly limited to `auth.users` provisioning (create, credential sync, orphan removal) and
 * first-organization bootstrap. Never use it for ordinary reads or writes of tenant data.
 */
export async function runAsOwner<T>(
  tx: Pick<RlsExecutor, 'execute'>,
  fn: () => Promise<T>,
): Promise<T> {
  await tx.execute(sql`RESET ROLE`)
  // On failure the error propagates and the surrounding transaction rolls back, which also
  // discards the transaction-local role, so the role is restored only after a successful step.
  const result = await fn()
  await tx.execute(sql`SET LOCAL role = 'authenticated'`)
  return result
}
