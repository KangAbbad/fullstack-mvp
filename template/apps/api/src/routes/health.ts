import { HealthResponseDTOSchema } from '@starter/shared/health'
import { Hono } from 'hono'
import type { ApiEnv } from '../env'
import { errorBody } from '../http/errors'
import { messagesOf } from '../http/messages'

export const healthRoutes = new Hono<ApiEnv>()

healthRoutes.get('/health', (c) => {
  const body = HealthResponseDTOSchema.parse({
    status: 'ok',
    service: 'api',
  })

  return c.json(body)
})

healthRoutes.get('/health/ready', async (c) => {
  const database = c.get('getDatabase')?.()
  if (!database) {
    return c.json(errorBody('database_unavailable', messagesOf(c).api.databaseUnavailable), 503)
  }

  try {
    await database.client`select 1`
  } catch {
    return c.json(errorBody('database_unavailable', messagesOf(c).api.databaseUnavailable), 503)
  }

  return c.json({ status: 'ok', service: 'api', database: 'ok' })
})
