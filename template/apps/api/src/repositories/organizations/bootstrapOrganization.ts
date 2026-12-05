import type { CreateOrganizationInput } from '@starter/shared/contracts'
import { eq } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { writeAuditLog } from '../../db/repository-helpers'
import { memberships, organizations, users } from '../../db/schema'
import type { AuditActor, OrganizationBootstrapResult } from '../../db/types'
import { RepositoryError } from '../../http/errors'

/**
 * PRIVILEGED OWNER HELPER (bypasses RLS on purpose). Limited to first-organization bootstrap:
 * an authenticated user cannot satisfy the `owner` write policies of an organization that does
 * not exist yet, so the organization, its `owner` membership, and the active organization pointer
 * are created in one owner-level transaction scoped to exactly one `userId`.
 *
 * With `onlyWhenNoMembership`, the row is created only when the user still has zero memberships
 * (race-safe through a row lock on `users`) and `null` is returned otherwise.
 */
export async function bootstrapOrganization({
  db,
  userId,
  input,
  actor,
  onlyWhenNoMembership = false,
}: {
  db: Database
  userId: string
  input: CreateOrganizationInput
  actor?: AuditActor | undefined
  onlyWhenNoMembership?: boolean
}): Promise<OrganizationBootstrapResult | null> {
  const name = input.name.trim()

  return db.transaction(async (tx) => {
    const userRowList = await tx
      .select({ id: users.id, activeOrganizationId: users.activeOrganizationId })
      .from(users)
      .where(eq(users.id, userId))
      .for('update')
      .limit(1)
    const user = userRowList[0]
    if (!user) throw new RepositoryError('not_found', 'Pengguna tidak ditemukan')

    if (onlyWhenNoMembership) {
      const existing = await tx.query.memberships.findFirst({
        where: eq(memberships.userId, userId),
        columns: { id: true },
      })
      if (existing) return null
    }

    const organizationRowList = await tx
      .insert(organizations)
      .values({ name, updatedBy: userId })
      .returning({ id: organizations.id, name: organizations.name })
    const organization = organizationRowList[0]
    if (!organization) throw new RepositoryError('conflict', 'Organisasi gagal dibuat')

    await tx.insert(memberships).values({
      organizationId: organization.id,
      userId,
      role: 'owner',
      createdBy: userId,
    })

    const activeOrganizationId = user.activeOrganizationId ?? organization.id
    if (!user.activeOrganizationId) {
      await tx
        .update(users)
        .set({ activeOrganizationId, updatedBy: userId })
        .where(eq(users.id, userId))
    }

    await writeAuditLog({
      executor: tx,
      organizationId: organization.id,
      actor: actor ?? { userId },
      fallbackUserId: userId,
      action: 'create',
      entityType: 'organization',
      entityId: organization.id,
      afterData: { id: organization.id, name: organization.name },
    })

    return {
      membership: {
        organizationId: organization.id,
        organizationName: organization.name,
        role: 'owner' as const,
      },
      activeOrganizationId,
    }
  })
}
