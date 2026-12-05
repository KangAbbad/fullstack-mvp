import { and, eq } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { withRlsContext, type RlsPrincipal } from '../../db/rls'
import { memberships } from '../../db/schema'
import type { UserAvatarRecord } from '../../db/types'
import { toUserAvatarRecord } from './findUserAvatarById'

/** Finds a member's avatar record scoped to an organization via relational membership lookup. */
export async function findMemberAvatarByUser({
  db,
  principal,
  organizationId,
  userId,
}: {
  db: Database
  principal: RlsPrincipal
  organizationId: string
  userId: string
}): Promise<UserAvatarRecord | null> {
  const membership = await withRlsContext(db, principal, (tx) =>
    tx.query.memberships.findFirst({
      where: and(eq(memberships.organizationId, organizationId), eq(memberships.userId, userId)),
      columns: { id: true },
      with: {
        user: {
          columns: {
            id: true,
            email: true,
            fullName: true,
            avatarPreset: true,
            avatarObjectKey: true,
          },
        },
      },
    }),
  )
  return membership?.user ? toUserAvatarRecord(membership.user) : null
}
