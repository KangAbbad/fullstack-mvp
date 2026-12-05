import {
  AUDIT_ACTION_LIST,
  AUDIT_ENTITY_TYPE_LIST,
  type AuditActionDTO,
  type AuditEntityTypeDTO,
  type AuditLogDTO,
} from '@starter/shared/contracts'
import { getAppLocale, getAppTimezone } from '@starter/shared/locale'
import { createFileRoute } from '@tanstack/react-router'
import { EyeIcon, HistoryIcon, SearchIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { RequireRole } from '@/components/auth/access'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DateRangePicker, type DateRange } from '@/components/ui/date-range-picker'
import { Dialog } from '@/components/ui/dialog'
import { DEFAULT_PAGE_SIZE } from '@/components/ui/pagination'
import { ResponsiveDataList } from '@/components/ui/responsive-data-list'
import { SimpleSelect, type SelectOption } from '@/components/ui/select'
import { EmptyState, ErrorState, ResponsiveListSkeleton } from '@/components/ui/states'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tooltip, TruncatedText } from '@/components/ui/tooltip'
import { useAuditLogList } from '@/hooks/api/useAuditLogList'
import { can } from '@/lib/access'
import { auditActionLabel, auditEntityTypeLabel } from '@/lib/audit-logs'
import { appLocale } from '@/lib/login'
import { useAppProfile } from '@/lib/use-app-profile'

const auditCopy = {
  id: {
    headTitle: 'Riwayat audit · __PROJECT_NAME__',
    title: 'Riwayat audit',
    description: 'Pantau aktivitas pembuatan, perubahan, dan penghapusan data di organisasi.',
    allActions: 'Semua aksi',
    allEntities: 'Semua entitas',
    systemActor: 'Sistem',
    resetFilter: 'Reset filter',
    loadingAria: 'Memuat riwayat audit',
    loadErrorFallback: 'Riwayat audit gagal dimuat. Periksa sambungan lalu coba lagi.',
    filteredEmptyTitle: 'Tidak ada riwayat yang cocok',
    filteredEmptyDescription: 'Ubah atau reset filter untuk melihat catatan lainnya.',
    emptyTitle: 'Belum ada riwayat audit',
    emptyDescription: 'Aktivitas pembuatan, perubahan, dan penghapusan data akan tercatat di sini.',
    colTime: 'Waktu',
    colActor: 'Pelaku',
    colAction: 'Aksi',
    colEntity: 'Entitas',
    colDetail: 'Detail',
    viewDetail: 'Lihat detail',
    viewDetailAria: (entityLabel: string, shortId: string) =>
      `Lihat detail ${entityLabel} ${shortId}`,
    paginationItemLabel: 'catatan',
    paginationAriaLabel: 'Paginasi riwayat audit',
    actionFilterAria: 'Filter aksi audit',
    entityFilterAria: 'Filter entitas audit',
    dateRangePlaceholder: 'Rentang tanggal',
    dateRangeAria: 'Rentang tanggal riwayat audit',
    noData: 'Tidak ada data',
    closeLabel: 'Tutup',
    changesSummary: 'Ringkasan perubahan',
    colField: 'Kolom',
    colBefore: 'Sebelum',
    colAfter: 'Sesudah',
    entityIdLabel: 'ID entitas',
    beforeDataTitle: 'Data sebelum',
    afterDataTitle: 'Data sesudah',
    metadataTitle: 'Informasi tambahan',
    detailDialogTitle: 'Detail riwayat audit',
  },
  en: {
    headTitle: 'Audit log · __PROJECT_NAME__',
    title: 'Audit log',
    description: 'Monitor create, update, and delete activity across your organization.',
    allActions: 'All actions',
    allEntities: 'All entities',
    systemActor: 'System',
    resetFilter: 'Reset filters',
    loadingAria: 'Loading audit log',
    loadErrorFallback: 'Failed to load audit log. Check your connection and try again.',
    filteredEmptyTitle: 'No matching entries',
    filteredEmptyDescription: 'Adjust or reset your filters to view other entries.',
    emptyTitle: 'No audit entries yet',
    emptyDescription: 'Create, update, and delete activity will be recorded here.',
    colTime: 'Time',
    colActor: 'Actor',
    colAction: 'Action',
    colEntity: 'Entity',
    colDetail: 'Detail',
    viewDetail: 'View details',
    viewDetailAria: (entityLabel: string, shortId: string) =>
      `View details for ${entityLabel} ${shortId}`,
    paginationItemLabel: 'entries',
    paginationAriaLabel: 'Audit log pagination',
    actionFilterAria: 'Filter audit action',
    entityFilterAria: 'Filter audit entity',
    dateRangePlaceholder: 'Date range',
    dateRangeAria: 'Audit log date range',
    noData: 'No data',
    closeLabel: 'Close',
    changesSummary: 'Change summary',
    colField: 'Field',
    colBefore: 'Before',
    colAfter: 'After',
    entityIdLabel: 'Entity ID',
    beforeDataTitle: 'Before data',
    afterDataTitle: 'After data',
    metadataTitle: 'Additional metadata',
    detailDialogTitle: 'Audit entry details',
  },
}[appLocale]

export const Route = createFileRoute('/_app/settings/audit-logs')({
  head: () => ({ meta: [{ title: auditCopy.headTitle }] }),
  component: AuditLogsSettingsPage,
})

const ACTION_FILTER_OPTIONS: readonly SelectOption<'all' | AuditActionDTO>[] = [
  { value: 'all', label: auditCopy.allActions },
  ...AUDIT_ACTION_LIST.map((action) => ({
    value: action,
    label: auditActionLabel(action),
  })),
]

const ENTITY_FILTER_OPTIONS: readonly SelectOption<'all' | AuditEntityTypeDTO>[] = [
  { value: 'all', label: auditCopy.allEntities },
  ...AUDIT_ENTITY_TYPE_LIST.map((entityType) => ({
    value: entityType,
    label: auditEntityTypeLabel(entityType),
  })),
]

function formatAuditTimestamp(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value

  const datePart = new Intl.DateTimeFormat(getAppLocale(), {
    timeZone: getAppTimezone(),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed)

  const timePart = new Intl.DateTimeFormat(getAppLocale(), {
    timeZone: getAppTimezone(),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(parsed)
    .replace(':', '.')

  const zoneName =
    new Intl.DateTimeFormat(getAppLocale(), { timeZone: getAppTimezone(), timeZoneName: 'short' })
      .formatToParts(parsed)
      .find((part) => part.type === 'timeZoneName')?.value ?? getAppTimezone()

  return `${datePart}, ${timePart} ${zoneName}`
}

function resolveActorDisplay(log: AuditLogDTO): { name: string; email: string | null } {
  const fullName = log.actorFullName?.trim() || null
  const email = log.actorEmail?.trim() || null

  if (fullName) {
    return {
      name: fullName,
      email: email && email !== fullName ? email : null,
    }
  }

  if (email) {
    return { name: email, email: null }
  }

  return { name: auditCopy.systemActor, email: null }
}

function shortEntityId(entityId: string): string {
  return entityId.length > 8 ? entityId.slice(0, 8) : entityId
}

function AuditActionBadge({ action }: { action: AuditActionDTO }) {
  if (action === 'create') {
    return <Badge variant="income">{auditActionLabel('create')}</Badge>
  }
  if (action === 'update') {
    return <Badge variant="due">{auditActionLabel('update')}</Badge>
  }
  return <Badge variant="expense">{auditActionLabel('delete')}</Badge>
}

function formatSnapshotValue(value: unknown): string {
  if (value === null || value === undefined) return '-'
  if (typeof value === 'string') return value || '""'
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

type ChangedFieldEntry = {
  key: string
  before: string
  after: string
}

function computeChangedFieldList(
  beforeData: Record<string, unknown> | null,
  afterData: Record<string, unknown> | null,
): ChangedFieldEntry[] {
  if (!beforeData || !afterData) return []
  const keyList = Array.from(new Set([...Object.keys(beforeData), ...Object.keys(afterData)]))
  const changeList: ChangedFieldEntry[] = []

  for (const key of keyList) {
    const beforeVal = beforeData[key]
    const afterVal = afterData[key]
    if (JSON.stringify(beforeVal) !== JSON.stringify(afterVal)) {
      changeList.push({
        key,
        before: formatSnapshotValue(beforeVal),
        after: formatSnapshotValue(afterVal),
      })
    }
  }

  return changeList
}

function AuditLogsSettingsPage() {
  const { me, role } = useAppProfile()
  const organizationId = me.activeOrganizationId
  const canReadAudit = can(role, 'audit.read')

  const [actionFilter, setActionFilter] = useState<'all' | AuditActionDTO>('all')
  const [entityTypeFilter, setEntityTypeFilter] = useState<'all' | AuditEntityTypeDTO>('all')
  const [dateRange, setDateRange] = useState<DateRange>({ from: '', to: '' })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE)
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLogDTO | null>(null)

  const offset = (page - 1) * pageSize
  const hasActiveFilters =
    actionFilter !== 'all' ||
    entityTypeFilter !== 'all' ||
    Boolean(dateRange.from) ||
    Boolean(dateRange.to)

  const {
    data: auditLogPage,
    isPending: isLoadingAuditLogs,
    isError: isAuditLogsError,
    error: auditLogsError,
    refetch: refetchAuditLogs,
  } = useAuditLogList({
    organizationId,
    enabled: Boolean(organizationId) && canReadAudit,
    limit: pageSize,
    offset,
    ...(actionFilter !== 'all' ? { action: actionFilter } : {}),
    ...(entityTypeFilter !== 'all' ? { entityType: entityTypeFilter } : {}),
    ...(dateRange.from ? { from: dateRange.from } : {}),
    ...(dateRange.to ? { to: dateRange.to } : {}),
  })

  const auditLogList = auditLogPage?.items ?? []
  const totalAuditLogs = auditLogPage?.total ?? 0

  function resetFilters() {
    setActionFilter('all')
    setEntityTypeFilter('all')
    setDateRange({ from: '', to: '' })
    setPage(1)
  }

  function updatePageSize(nextSize: number) {
    setPageSize(nextSize)
    setPage(1)
  }

  function showAuditLogDetailDialog(auditLog: AuditLogDTO) {
    setSelectedAuditLog(auditLog)
  }

  function changeDetailDialogOpen(open: boolean) {
    if (!open) setSelectedAuditLog(null)
  }

  const resetFiltersControl = hasActiveFilters ? (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 px-4"
        onClick={resetFilters}
      >
        {auditCopy.resetFilter}
      </Button>
    </div>
  ) : null

  let contentView
  if (isLoadingAuditLogs) {
    contentView = <ResponsiveListSkeleton rows={5} columns={5} ariaLabel={auditCopy.loadingAria} />
  } else if (isAuditLogsError) {
    const errorDescription =
      auditLogsError instanceof Error ? auditLogsError.message : auditCopy.loadErrorFallback
    contentView = (
      <ErrorState description={errorDescription} onRetry={() => void refetchAuditLogs()} />
    )
  } else if (auditLogList.length === 0) {
    if (hasActiveFilters) {
      const resetEmptyAction = (
        <Button type="button" variant="outline" onClick={resetFilters}>
          {auditCopy.resetFilter}
        </Button>
      )
      contentView = (
        <EmptyState
          icon={SearchIcon}
          title={auditCopy.filteredEmptyTitle}
          description={auditCopy.filteredEmptyDescription}
          action={resetEmptyAction}
        />
      )
    } else {
      contentView = (
        <EmptyState
          icon={HistoryIcon}
          title={auditCopy.emptyTitle}
          description={auditCopy.emptyDescription}
        />
      )
    }
  } else {
    contentView = (
      <ResponsiveDataList
        items={auditLogList}
        getKey={(auditLog) => auditLog.id}
        desktopTableHeader={
          <TableRow>
            <TableHead>{auditCopy.colTime}</TableHead>
            <TableHead>{auditCopy.colActor}</TableHead>
            <TableHead>{auditCopy.colAction}</TableHead>
            <TableHead>{auditCopy.colEntity}</TableHead>
            <TableHead className="text-right">{auditCopy.colDetail}</TableHead>
          </TableRow>
        }
        renderDesktopRow={(auditLog) => {
          const actor = resolveActorDisplay(auditLog)
          const entityLabel = auditEntityTypeLabel(auditLog.entityType)
          const formattedTime = formatAuditTimestamp(auditLog.createdAt)
          const actorEmailLine = actor.email ? (
            <TruncatedText as="div" text={actor.email} className="text-sm text-muted-foreground" />
          ) : null

          return (
            <TableRow>
              <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                {formattedTime}
              </TableCell>
              <TableCell>
                <div className="min-w-0">
                  <TruncatedText
                    as="div"
                    text={actor.name}
                    className="font-medium text-foreground"
                  />
                  {actorEmailLine}
                </div>
              </TableCell>
              <TableCell className="whitespace-nowrap">
                <AuditActionBadge action={auditLog.action} />
              </TableCell>
              <TableCell>
                <div className="min-w-0">
                  <div className="font-medium text-foreground">{entityLabel}</div>
                  <Tooltip content={auditLog.entityId}>
                    <span className="font-mono text-sm text-muted-foreground tabular-nums">
                      #{shortEntityId(auditLog.entityId)}
                    </span>
                  </Tooltip>
                </div>
              </TableCell>
              <TableCell className="text-right whitespace-nowrap">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={auditCopy.viewDetailAria(
                    entityLabel,
                    shortEntityId(auditLog.entityId),
                  )}
                  className="min-h-11"
                  onClick={() => showAuditLogDetailDialog(auditLog)}
                >
                  <EyeIcon className="size-4" aria-hidden="true" />
                  {auditCopy.viewDetail}
                </Button>
              </TableCell>
            </TableRow>
          )
        }}
        renderMobileCard={(auditLog) => {
          const actor = resolveActorDisplay(auditLog)
          const entityLabel = auditEntityTypeLabel(auditLog.entityType)
          const actorEmailLine = actor.email ? (
            <TruncatedText as="div" text={actor.email} className="text-sm text-muted-foreground" />
          ) : null

          return (
            <Card className="p-4">
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm text-muted-foreground tabular-nums">
                  {formatAuditTimestamp(auditLog.createdAt)}
                </span>
                <AuditActionBadge action={auditLog.action} />
              </div>
              <div className="mt-2.5 space-y-1">
                <TruncatedText
                  as="div"
                  text={actor.name}
                  className="font-semibold text-foreground"
                />
                {actorEmailLine}
                <div className="pt-1 text-sm text-foreground">
                  <span>{entityLabel}</span>{' '}
                  <span className="font-mono text-sm text-muted-foreground tabular-nums">
                    #{shortEntityId(auditLog.entityId)}
                  </span>
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={auditCopy.viewDetailAria(
                    entityLabel,
                    shortEntityId(auditLog.entityId),
                  )}
                  className="min-h-11"
                  onClick={() => showAuditLogDetailDialog(auditLog)}
                >
                  <EyeIcon className="size-4" aria-hidden="true" />
                  {auditCopy.viewDetail}
                </Button>
              </div>
            </Card>
          )
        }}
        pagination={{
          page,
          pageSize,
          total: totalAuditLogs,
          itemLabel: auditCopy.paginationItemLabel,
          ariaLabel: auditCopy.paginationAriaLabel,
          onPageChange: setPage,
          onPageSizeChange: updatePageSize,
        }}
      />
    )
  }

  return (
    <RequireRole role={role} action="audit.read">
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 *:min-w-0">
        <PageHeader title={auditCopy.title} description={auditCopy.description} />

        <Card>
          <CardContent className="space-y-3 p-3.5 sm:p-4">
            <div className="grid min-w-0 grid-cols-1 gap-3 *:min-w-0 sm:grid-cols-2 lg:grid-cols-4">
              <SimpleSelect
                id="audit-filter-action"
                ariaLabel={auditCopy.actionFilterAria}
                placeholder={auditCopy.allActions}
                options={ACTION_FILTER_OPTIONS}
                value={actionFilter}
                onValueChange={(nextValue) => {
                  setActionFilter(nextValue)
                  setPage(1)
                }}
              />

              <SimpleSelect
                id="audit-filter-entity"
                ariaLabel={auditCopy.entityFilterAria}
                placeholder={auditCopy.allEntities}
                options={ENTITY_FILTER_OPTIONS}
                value={entityTypeFilter}
                onValueChange={(nextValue) => {
                  setEntityTypeFilter(nextValue)
                  setPage(1)
                }}
              />

              <div className="sm:col-span-2">
                <DateRangePicker
                  id="audit-filter-date-range"
                  value={dateRange}
                  allowClear
                  placeholder={auditCopy.dateRangePlaceholder}
                  aria-label={auditCopy.dateRangeAria}
                  onChange={(nextRange) => {
                    setDateRange(nextRange)
                    setPage(1)
                  }}
                />
              </div>
            </div>

            {resetFiltersControl}
          </CardContent>
        </Card>

        {contentView}
      </div>

      <AuditSnapshotDialog auditLog={selectedAuditLog} onOpenChange={changeDetailDialogOpen} />
    </RequireRole>
  )
}

function SnapshotSection({ title, data }: { title: string; data: Record<string, unknown> | null }) {
  const hasEntries = data !== null && Object.keys(data).length > 0
  const snapshotContent = hasEntries ? (
    <pre className="max-h-56 overflow-auto rounded-xl border border-border bg-muted/40 p-3 font-mono text-sm leading-relaxed text-foreground">
      {JSON.stringify(data, null, 2)}
    </pre>
  ) : (
    <p className="rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-sm text-muted-foreground">
      {auditCopy.noData}
    </p>
  )

  return (
    <section className="space-y-1.5">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {snapshotContent}
    </section>
  )
}

function AuditSnapshotDialog({
  auditLog,
  onOpenChange,
}: {
  auditLog: AuditLogDTO | null
  onOpenChange: (open: boolean) => void
}) {
  const actor = useMemo(() => (auditLog ? resolveActorDisplay(auditLog) : null), [auditLog])
  const changedFieldList = useMemo(
    () => (auditLog ? computeChangedFieldList(auditLog.beforeData, auditLog.afterData) : []),
    [auditLog],
  )

  const dialogDescription = auditLog
    ? `${auditEntityTypeLabel(auditLog.entityType)} · ${formatAuditTimestamp(auditLog.createdAt)}`
    : undefined

  const dialogFooter = (
    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
      {auditCopy.closeLabel}
    </Button>
  )

  let dialogBody = null
  if (auditLog && actor) {
    const actorEmailText = actor.email ? (
      <p className="text-sm text-muted-foreground">{actor.email}</p>
    ) : null

    const changedFieldsSection =
      changedFieldList.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">{auditCopy.changesSummary}</h3>
          <div className="overflow-hidden rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{auditCopy.colField}</TableHead>
                  <TableHead>{auditCopy.colBefore}</TableHead>
                  <TableHead>{auditCopy.colAfter}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {changedFieldList.map((changedField) => (
                  <TableRow key={changedField.key}>
                    <TableCell className="font-mono text-sm font-medium text-foreground">
                      {changedField.key}
                    </TableCell>
                    <TableCell className="font-mono text-sm break-all text-muted-foreground">
                      {changedField.before}
                    </TableCell>
                    <TableCell className="font-mono text-sm break-all text-foreground">
                      {changedField.after}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null

    dialogBody = (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-muted/30 p-4 sm:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{auditCopy.colActor}</p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">{actor.name}</p>
            {actorEmailText}
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{auditCopy.colAction}</p>
            <div className="mt-1">
              <AuditActionBadge action={auditLog.action} />
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{auditCopy.colEntity}</p>
            <p className="mt-0.5 text-sm font-medium text-foreground">
              {auditEntityTypeLabel(auditLog.entityType)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{auditCopy.entityIdLabel}</p>
            <p className="mt-0.5 font-mono text-sm break-all text-foreground tabular-nums">
              {auditLog.entityId}
            </p>
          </div>
        </div>

        {changedFieldsSection}

        <SnapshotSection title={auditCopy.beforeDataTitle} data={auditLog.beforeData} />
        <SnapshotSection title={auditCopy.afterDataTitle} data={auditLog.afterData} />
        <SnapshotSection title={auditCopy.metadataTitle} data={auditLog.metadata} />
      </div>
    )
  }

  return (
    <Dialog
      open={auditLog !== null}
      title={auditCopy.detailDialogTitle}
      description={dialogDescription}
      footer={dialogFooter}
      className="max-w-2xl"
      onOpenChange={onOpenChange}
    >
      {dialogBody}
    </Dialog>
  )
}
