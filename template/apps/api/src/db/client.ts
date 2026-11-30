import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { dbSchema } from './schema'

export type Database = ReturnType<typeof drizzle<typeof dbSchema>>

export type DatabaseInstance = {
  db: Database
  client: ReturnType<typeof postgres>
}

const developmentDatabaseCache = new Map<string, DatabaseInstance>()

export function createDatabase(
  databaseUrl: string,
  options?: { max?: number; idleTimeout?: number },
): DatabaseInstance {
  const client = postgres(databaseUrl, {
    prepare: false,
    max: options?.max ?? 4,
    fetch_types: false,
    connect_timeout: 10,
    idle_timeout: options?.idleTimeout ?? 5,
  })

  return {
    db: drizzle(client, { schema: dbSchema }),
    client,
  }
}

export function getDevelopmentDatabase(databaseUrl: string): DatabaseInstance {
  const existing = developmentDatabaseCache.get(databaseUrl)
  if (existing) return existing

  const instance = createDatabase(databaseUrl, { max: 5, idleTimeout: 30 })
  developmentDatabaseCache.set(databaseUrl, instance)
  return instance
}
