import { CreateOrganizationInputSchema } from '@starter/shared/contracts'
import { Hono } from 'hono'
import { invalidatePrincipalCache } from '../auth/jwt'
import type { ApiEnv } from '../env'
import { RepositoryError, errorBody } from '../http/errors'
import { messagesOf, repositoryErrorMessage, repositoryErrorStatus } from '../http/messages'
import { requirePrincipal } from '../middleware/auth'
import { actorFromContext } from './core'

export const organizationRoutes = new Hono<ApiEnv>()

/** Creates an additional organization where the caller becomes `owner`. */
organizationRoutes.post('/', requirePrincipal(), async (c) => {
  const messages = messagesOf(c)
  const principal = c.get('principal')
  if (!principal) {
    return c.json(errorBody('unauthorized', messages.api.unauthorized), 401)
  }

  const rawBody: unknown = await c.req.json().catch(() => null)
  const parsed = CreateOrganizationInputSchema.safeParse(rawBody)
  if (!parsed.success) {
    const rawName =
      typeof rawBody === 'object' && rawBody !== null
        ? (rawBody as { name?: unknown }).name
        : undefined
    const trimmedName = typeof rawName === 'string' ? rawName.trim() : ''
    const message =
      trimmedName.length > 120
        ? messages.organization.nameTooLong
        : trimmedName.length === 0
          ? messages.organization.nameRequired
          : messages.api.validation
    return c.json(errorBody('validation_error', message), 400)
  }

  const repository = c.var.repository
  if (!repository) {
    return c.json(errorBody('database_unavailable', messages.api.databaseUnavailable), 503)
  }

  try {
    const created = await repository.createOrganization(
      principal.user.id,
      parsed.data,
      actorFromContext(c),
    )
    invalidatePrincipalCache(principal.user.id)
    return c.json(created.membership, 201)
  } catch (err) {
    if (err instanceof RepositoryError) {
      return c.json(
        errorBody(err.code, repositoryErrorMessage(messages, err)),
        repositoryErrorStatus(err),
      )
    }
    throw err
  }
})
