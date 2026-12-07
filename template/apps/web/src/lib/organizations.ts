import type { MeResponseDTO, MembershipDTO } from '@starter/shared/auth'
import type { QueryClient } from '@tanstack/react-query'
import { activeRole, routeAccess } from '@/lib/access'
import { clearCachedMeSnapshot, meQueryOptions } from '@/lib/me'
import { createOrganizationRequest } from '@/services/organizations'
import { profileStore } from '@/stores/profile'

export type CreateOrganizationAndRefreshInput = {
  name: string
  queryClient: QueryClient
  pathname?: string
}

export type CreateOrganizationAndRefreshResult = {
  membership: MembershipDTO
  me: MeResponseDTO
}

/** Creates an organization, refreshes `['me']`, and updates `profileStore` immediately. */
export async function createOrganizationAndRefresh({
  name,
  queryClient,
  pathname,
}: CreateOrganizationAndRefreshInput): Promise<CreateOrganizationAndRefreshResult> {
  const membership = await createOrganizationRequest({ name })

  clearCachedMeSnapshot()
  await queryClient.invalidateQueries({ queryKey: ['me'] })
  const me = await queryClient.fetchQuery(meQueryOptions())

  const role = activeRole(me)
  const resolvedPath = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  profileStore.current.set({
    me,
    role,
    access: routeAccess(role, resolvedPath),
  })

  return { membership, me }
}
