import type {
  AuditEntityTypeDTO,
  AuditLogDTO,
  AuditLogListParamsDTO,
} from '@starter/shared/contracts'
import { and, count, desc, eq, gte, lt, type SQL } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { totalOf } from '../../db/repository-helpers'
import { withRlsContext, type RlsPrincipal } from '../../db/rls'
import { auditLogs, type AuditLogRowDTO } from '../../db/schema'
import { jakartaDayStart, jakartaNextDayStart, type Page } from '../../db/types'

function toAuditLogDTO(row: AuditLogRowDTO): AuditLogDTO {
  return {
    id: row.id,
    organizationId: row.organizationId,
    actorUserId: row.actorUserId,
    actorEmail: row.actorEmail,
    actorFullName: row.actorFullName,
    action: row.action,
    entityType: row.entityType as AuditEntityTypeDTO,
    entityId: row.entityId,
    beforeData: row.beforeData ?? null,
    afterData: row.afterData ?? null,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  }
}

/** Lists paginated audit log entries for an organization using day filters in the configured app timezone. */
export async function findAuditLogList({
  db,
  principal,
  organizationId,
  query,
}: {
  db: Database
  principal: RlsPrincipal
  organizationId: string
  query: AuditLogListParamsDTO
}): Promise<Page<AuditLogDTO>> {
  const filterList: SQL[] = [eq(auditLogs.organizationId, organizationId)]
  if (query.entityType) filterList.push(eq(auditLogs.entityType, query.entityType))
  if (query.action) filterList.push(eq(auditLogs.action, query.action))
  if (query.actorUserId) filterList.push(eq(auditLogs.actorUserId, query.actorUserId))
  if (query.entityId) filterList.push(eq(auditLogs.entityId, query.entityId))
  if (query.from) filterList.push(gte(auditLogs.createdAt, jakartaDayStart(query.from)))
  if (query.to) filterList.push(lt(auditLogs.createdAt, jakartaNextDayStart(query.to)))

  const limit = query.limit ?? 10
  const offset = query.offset ?? 0
  const where = and(...filterList)
  const [auditRowList, countRowList] = await withRlsContext(db, principal, async (tx) => {
    const rowList = await tx.query.auditLogs.findMany({
      where,
      orderBy: [desc(auditLogs.createdAt), desc(auditLogs.id)],
      limit,
      offset,
    })
    const totalList = await tx.select({ total: count() }).from(auditLogs).where(where)
    return [rowList, totalList] as const
  })

  return {
    items: auditRowList.map(toAuditLogDTO),
    limit,
    offset,
    total: totalOf(countRowList),
  }
}
