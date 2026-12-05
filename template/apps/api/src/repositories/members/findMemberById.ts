import type { MemberDTO } from '@starter/shared/contracts'
import { and, eq } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { withRlsContext, type RlsPrincipal } from '../../db/rls'
import { memberships } from '../../db/schema'
import { toMemberDTO } from './findMemberList'

/** Finds a single organization member by membership ID including user profile and avatar fields. */
export async function findMemberById({
  db,
  principal,
  organizationId,
  memberId,
}: {
  db: Database
  principal: RlsPrincipal
  organizationId: string
  memberId: string
}): Promise<MemberDTO | null> {
  const membershipRow = await withRlsContext(db, principal, (tx) =>
    tx.query.memberships.findFirst({
      where: and(eq(memberships.organizationId, organizationId), eq(memberships.id, memberId)),
      columns: {
        id: true,
        organizationId: true,
        userId: true,
        role: true,
      },
      with: {
        user: {
          columns: {
            email: true,
            fullName: true,
            avatarPreset: true,
            avatarObjectKey: true,
          },
        },
      },
    }),
  )
  if (!membershipRow?.user) return null

  return toMemberDTO({
    id: membershipRow.id,
    organizationId: membershipRow.organizationId,
    userId: membershipRow.userId,
    role: membershipRow.role,
    user: membershipRow.user,
  })
}
