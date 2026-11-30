import { describe, expect, it } from 'vitest'
import {
  classifyLoginError,
  classifyThrown,
  loginCopy,
  loginFailureMessage,
  loginFieldErrors,
  loginSchema,
  LoginError,
} from './login'

describe('loginSchema', () => {
  it('requires a valid email and password of at least 8 characters', () => {
    expect(
      loginSchema.safeParse({ email: 'sari@manatek.co.id', password: 'password12' }).success,
    ).toBe(true)

    const invalid = loginSchema.safeParse({ email: 'not-an-email', password: 'short' })
    expect(invalid.success).toBe(false)
    if (!invalid.success) {
      expect(loginFieldErrors(invalid.error)).toEqual({
        email: 'Masukkan email yang valid',
        password: 'Kata sandi minimal 8 karakter',
      })
    }
  })
})

describe('login messages and classification', () => {
  it('uses expected copy for credentials, network, and expiration', () => {
    expect(loginFailureMessage('credentials')).toBe(loginCopy.credentials)
    expect(loginCopy.credentials).toBe('Email atau kata sandi tidak cocok.')
    expect(loginCopy.network).toBe('Tidak bisa menghubungi server. Coba lagi.')
    expect(loginCopy.expired).toBe('Sesi Anda sudah berakhir. Masuk kembali.')
  })

  it('recognizes Supabase errors for credentials and network', () => {
    expect(classifyLoginError({ message: 'Invalid login credentials', status: 400 })).toBe(
      'credentials',
    )
    expect(classifyLoginError({ message: 'Failed to fetch', status: 0 })).toBe('network')
    expect(classifyLoginError({ message: 'Email not confirmed', status: 400 })).toBe('unknown')
    expect(classifyThrown(new TypeError('Failed to fetch'))).toBe('network')
    expect(classifyThrown(new LoginError('config'))).toBe('config')
  })
})
