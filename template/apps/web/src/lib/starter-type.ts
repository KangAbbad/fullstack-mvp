export type StarterArchetype = 'dashboard' | 'saas' | 'minimal'

export const RAW_STARTER_TYPE = '__STARTER_TYPE__' as string

export function resolveStarterType(raw?: string | null): StarterArchetype {
  const normalized = raw?.trim().toLowerCase()
  if (normalized === 'saas') return 'saas'
  if (normalized === 'minimal') return 'minimal'
  return 'dashboard'
}

export const STARTER_TYPE: StarterArchetype = resolveStarterType(RAW_STARTER_TYPE)
