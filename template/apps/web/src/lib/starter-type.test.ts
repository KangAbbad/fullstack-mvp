import { describe, expect, it } from 'vitest'
import { resolveStarterType } from './starter-type'

describe('resolveStarterType', () => {
  it('returns saas and minimal when explicitly configured', () => {
    expect(resolveStarterType('saas')).toBe('saas')
    expect(resolveStarterType(' SAAS ')).toBe('saas')
    expect(resolveStarterType('minimal')).toBe('minimal')
    expect(resolveStarterType('Minimal')).toBe('minimal')
  })

  it('falls back to dashboard for dashboard, empty values, or unreplaced placeholder', () => {
    expect(resolveStarterType('dashboard')).toBe('dashboard')
    expect(resolveStarterType('unknown')).toBe('dashboard')
    expect(resolveStarterType('__' + 'STARTER_TYPE__')).toBe('dashboard')
    expect(resolveStarterType('')).toBe('dashboard')
    expect(resolveStarterType(null)).toBe('dashboard')
    expect(resolveStarterType(undefined)).toBe('dashboard')
  })
})
