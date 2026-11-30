import { HealthResponseDTOSchema } from '@starter/shared/health'
import { Hono } from 'hono'
import type { ApiEnv } from '../env'

export const healthRoutes = new Hono<ApiEnv>()

healthRoutes.get('/health', (c) => {
  const body = HealthResponseDTOSchema.parse({
    status: 'ok',
    service: 'api',
  })

  return c.json(body)
})
