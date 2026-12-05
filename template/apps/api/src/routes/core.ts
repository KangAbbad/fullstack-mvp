import {
  AuditLogListParamsDTOSchema,
  CreateMemberRequestBodyDTOSchema,
  UpdateMemberRequestBodyDTOSchema,
} from '@starter/shared/contracts'
import { Hono, type Context } from 'hono'
import { z } from 'zod/v4-mini'
import { invalidatePrincipalCache } from '../auth/jwt'
import type { AuditActor } from '../db/types'
import type { ApiEnv } from '../env'
import { RepositoryError, errorBody, formatZodError } from '../http/errors'
import { messagesOf, repositoryErrorMessage, repositoryErrorStatus } from '../http/messages'
import { requireOwner } from '../middleware/auth'
import { resolveAttachmentStorage } from '../storage/r2'

export function actorFromContext(c: Context<ApiEnv>): AuditActor {
  const principal = c.get('principal')
  return {
    userId: principal?.user.id ?? null,
    email: principal?.user.email ?? null,
    fullName: principal?.user.fullName ?? null,
  }
}

function validationMessage(c: Context<ApiEnv>, error: Parameters<typeof formatZodError>[0]) {
  return `${messagesOf(c).api.validation} ${formatZodError(error)}`
}

export const coreRoutes = new Hono<ApiEnv>()

coreRoutes.get('/members', requireOwner(), async (c) => {
  const organizationId = c.req.param('organizationId')!
  const items = await c.get('repository').listMembers(organizationId)
  return c.json({ items })
})

coreRoutes.post('/members', requireOwner(), async (c) => {
  const organizationId = c.req.param('organizationId')!
  const rawBody = await c.req.json().catch(() => null)
  const parsed = CreateMemberRequestBodyDTOSchema.safeParse(rawBody)
  if (!parsed.success) {
    return c.json(errorBody('validation_error', validationMessage(c, parsed.error)), 400)
  }

  try {
    const member = await c
      .get('repository')
      .createMember(organizationId, parsed.data, actorFromContext(c))
    invalidatePrincipalCache(member.userId)
    return c.json(member, 201)
  } catch (err) {
    if (err instanceof RepositoryError) {
      return c.json(
        errorBody(err.code, repositoryErrorMessage(messagesOf(c), err)),
        repositoryErrorStatus(err),
      )
    }
    throw err
  }
})

coreRoutes.patch('/members/:memberId', requireOwner(), async (c) => {
  const organizationId = c.req.param('organizationId')!
  const memberId = c.req.param('memberId')
  if (!z.uuid().safeParse(memberId).success) {
    return c.json(errorBody('validation_error', messagesOf(c).api.validation), 400)
  }

  const rawBody = await c.req.json().catch(() => null)
  const parsed = UpdateMemberRequestBodyDTOSchema.safeParse(rawBody)
  if (!parsed.success) {
    return c.json(errorBody('validation_error', validationMessage(c, parsed.error)), 400)
  }

  try {
    const updated = await c
      .get('repository')
      .updateMember(organizationId, memberId, parsed.data, actorFromContext(c))
    if (!updated) {
      return c.json(errorBody('not_found', messagesOf(c).member.notFound), 404)
    }
    invalidatePrincipalCache(updated.userId)
    return c.json(updated)
  } catch (err) {
    if (err instanceof RepositoryError) {
      return c.json(
        errorBody(err.code, repositoryErrorMessage(messagesOf(c), err)),
        repositoryErrorStatus(err),
      )
    }
    throw err
  }
})

coreRoutes.delete('/members/:memberId', requireOwner(), async (c) => {
  const organizationId = c.req.param('organizationId')!
  const memberId = c.req.param('memberId')
  if (!z.uuid().safeParse(memberId).success) {
    return c.json(errorBody('validation_error', messagesOf(c).api.validation), 400)
  }

  let result
  try {
    result = await c.get('repository').deleteMember(organizationId, memberId, actorFromContext(c))
  } catch (err) {
    if (err instanceof RepositoryError) {
      return c.json(
        errorBody(err.code, repositoryErrorMessage(messagesOf(c), err)),
        repositoryErrorStatus(err),
      )
    }
    throw err
  }
  if (result.status === 'missing') {
    return c.json(errorBody('not_found', messagesOf(c).member.notFound), 404)
  }

  invalidatePrincipalCache(result.userId)
  // The avatar belongs to the user account. It is removed only when the account itself is gone,
  // never while the user still belongs to another organization.
  if (result.canDeleteAuthAccount === true && result.avatarObjectKey) {
    const storage = resolveAttachmentStorage(c.env, c.var.storage)
    await storage?.delete(result.avatarObjectKey).catch(() => undefined)
  }

  return c.json({ ok: true })
})

coreRoutes.get('/members/:userId/avatar', async (c) => {
  const organizationId = c.req.param('organizationId')!
  const userId = c.req.param('userId')
  if (!z.uuid().safeParse(userId).success) {
    return c.json(errorBody('validation_error', messagesOf(c).api.validation), 400)
  }

  const record = await c.get('repository').getOrganizationMemberAvatar(organizationId, userId)
  if (!record?.avatarObjectKey) {
    return c.json(errorBody('not_found', messagesOf(c).api.notFound), 404)
  }

  const storage = resolveAttachmentStorage(c.env, c.var.storage)
  if (!storage) {
    return c.json(errorBody('internal_error', messagesOf(c).avatar.storageUnavailable), 503)
  }

  const file = await storage.get(record.avatarObjectKey)
  if (!file) {
    return c.json(errorBody('not_found', messagesOf(c).api.notFound), 404)
  }

  return new Response(file.body, {
    status: 200,
    headers: {
      'Content-Type': file.contentType || 'image/webp',
      'Cache-Control': 'private, max-age=300',
    },
  })
})

coreRoutes.get('/audit-logs', requireOwner(), async (c) => {
  const organizationId = c.req.param('organizationId')!
  const parsed = AuditLogListParamsDTOSchema.safeParse(c.req.query())
  if (!parsed.success) {
    return c.json(errorBody('validation_error', validationMessage(c, parsed.error)), 400)
  }

  const page = await c.get('repository').listAuditLogs(organizationId, parsed.data)
  return c.json(page)
})
