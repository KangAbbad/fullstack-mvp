import { and, eq, ne, sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import {
  actorUserIdOf,
  resolveAuditActor,
  throwIfConflictConstraint,
  writeAuditLog,
} from '../../db/repository-helpers'
import { runAsOwner, withRlsContext, type RlsPrincipal } from '../../db/rls'
import { memberships, users } from '../../db/schema'
import { memberSnapshot, type AuditActor, type DeleteMemberResult } from '../../db/types'
import { assertAnotherOwnerRemains } from './updateMember'

class MemberAlreadyRemovedError extends Error {}

/**
 * Removes an organization membership and protects the last owner.
 *
 * `canDeleteAuthAccount` is `true` only when the user has no membership left in ANY organization.
 * That cross-organization check and the `auth.users` removal are privileged owner steps because
 * RLS correctly hides memberships of other organizations from the acting owner.
 */
export async function deleteMember({
  db,
  principal,
  organizationId,
  memberId,
  actor,
}: {
  db: Database
  principal: RlsPrincipal
  organizationId: string
  memberId: string
  actor?: AuditActor | undefined
}): Promise<DeleteMemberResult> {
  const actorUserId = actorUserIdOf({ actor, fallbackUserId: principal.userId })
  try {
    return await withRlsContext(db, principal, async (tx) => {
      const current = await tx.query.memberships.findFirst({
        where: and(eq(memberships.organizationId, organizationId), eq(memberships.id, memberId)),
        columns: {
          id: true,
          role: true,
          userId: true,
        },
        with: {
          user: {
            columns: {
              email: true,
              fullName: true,
              avatarObjectKey: true,
              activeOrganizationId: true,
            },
          },
        },
      })
      if (!current?.user) return { status: 'missing' } as const

      if (current.role === 'owner') {
        await assertAnotherOwnerRemains({
          executor: tx,
          organizationId,
          membershipId: current.id,
        })
      }

      const resolvedActor = await resolveAuditActor({
        executor: tx,
        actor,
        knownUser: {
          id: current.userId,
          email: current.user.email,
          fullName: current.user.fullName,
        },
      })

      try {
        // Must run while the actor still shares the organization with the member (RLS).
        if (current.user.activeOrganizationId === organizationId) {
          await tx
            .update(users)
            .set({ activeOrganizationId: null, updatedBy: actorUserId })
            .where(
              and(eq(users.id, current.userId), eq(users.activeOrganizationId, organizationId)),
            )
        }

        // PRIVILEGED OWNER STEP: memberships in other organizations are invisible under RLS.
        const remainingMembership = await runAsOwner(tx, () =>
          tx.query.memberships.findFirst({
            where: and(eq(memberships.userId, current.userId), ne(memberships.id, current.id)),
            columns: { id: true },
          }),
        )
        const canDeleteAuthAccount = !remainingMembership

        const rawAvatarKey = current.user.avatarObjectKey
        const avatarObjectKey = rawAvatarKey && rawAvatarKey.trim().length > 0 ? rawAvatarKey : null

        // Written before the membership disappears so a self-removing owner still passes RLS.
        await writeAuditLog({
          executor: tx,
          organizationId,
          resolvedActor:
            canDeleteAuthAccount && resolvedActor.userId === current.userId
              ? { ...resolvedActor, userId: null }
              : resolvedActor,
          action: 'delete',
          entityType: 'member',
          entityId: current.id,
          beforeData: memberSnapshot({
            id: current.id,
            organizationId,
            userId: current.userId,
            email: current.user.email,
            fullName: current.user.fullName,
            role: current.role,
          }),
          metadata: {
            userId: current.userId,
            canDeleteAuthAccount,
          },
        })

        const deletedRowList = await tx
          .delete(memberships)
          .where(and(eq(memberships.organizationId, organizationId), eq(memberships.id, memberId)))
          .returning({ id: memberships.id })
        if (!deletedRowList[0]) throw new MemberAlreadyRemovedError()

        if (canDeleteAuthAccount) {
          // PRIVILEGED OWNER STEP: auth.users deprovisioning, guarded against concurrent re-adds.
          await runAsOwner(tx, async () => {
            await tx.execute(sql`
              DELETE FROM auth.users
              WHERE id = ${current.userId}::uuid
                AND NOT EXISTS (
                  SELECT 1 FROM public.memberships WHERE user_id = ${current.userId}::uuid
                )
            `)
            await tx
              .delete(users)
              .where(
                and(
                  eq(users.id, current.userId),
                  sql`NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = ${current.userId}::uuid)`,
                ),
              )
          })
        }

        return {
          status: 'deleted' as const,
          userId: current.userId,
          avatarObjectKey,
          canDeleteAuthAccount,
        }
      } catch (error) {
        if (error instanceof MemberAlreadyRemovedError) throw error
        return throwIfConflictConstraint({ error, message: 'Pengguna gagal dihapus' })
      }
    })
  } catch (error) {
    if (error instanceof MemberAlreadyRemovedError) return { status: 'missing' }
    throw error
  }
}
