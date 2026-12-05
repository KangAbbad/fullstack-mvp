import { eq } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { withRlsContext, type RlsPrincipal } from '../../db/rls'
import { users } from '../../db/schema'
import { normalizeAvatarPreset, type UserAvatarRecord } from '../../db/types'

export function toUserAvatarRecord(row: {
  id?: string
  userId?: string
  email: string
  fullName: string | null
  avatarPreset: string | null | undefined
  avatarObjectKey: string | null | undefined
}): UserAvatarRecord {
  const userId = row.userId ?? row.id ?? ''
  return {
    userId,
    email: row.email,
    fullName: row.fullName,
    avatarPreset: normalizeAvatarPreset(row.avatarPreset),
    avatarObjectKey:
      row.avatarObjectKey && row.avatarObjectKey.trim().length > 0 ? row.avatarObjectKey : null,
  }
}

/** Finds a user's avatar preset and custom object key by user ID. */
export async function findUserAvatarById({
  db,
  principal,
  userId,
}: {
  db: Database
  principal: RlsPrincipal
  userId: string
}): Promise<UserAvatarRecord | null> {
  const userRow = await withRlsContext(db, principal, (tx) =>
    tx.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        id: true,
        email: true,
        fullName: true,
        avatarPreset: true,
        avatarObjectKey: true,
      },
    }),
  )
  return userRow ? toUserAvatarRecord(userRow) : null
}
