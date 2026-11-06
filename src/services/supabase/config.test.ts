import { describe, expect, it } from 'vitest'
import { readSupabaseConfig } from './config'

const key = 'sb_publishable_SOLO_PRUEBA_NO_ES_UNA_CREDENCIAL'
describe('configuración pública sin secretos', () => {
  it('permite continuar sin configuración', () => {
    expect(readSupabaseConfig({})).toBeNull()
  })
  it('rechaza configuración parcial', () => {
    expect(() =>
      readSupabaseConfig({ VITE_SUPABASE_URL: 'https://example.supabase.co' }),
    ).toThrow('incompleta')
  })
  it('acepta HTTPS y clave publicable', () => {
    expect(
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'https://example.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: key,
      }),
    ).toEqual({ url: 'https://example.supabase.co', publishableKey: key })
  })
  it('acepta HTTP solo para Supabase local', () => {
    expect(
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
        VITE_SUPABASE_PUBLISHABLE_KEY: key,
      })?.url,
    ).toBe('http://127.0.0.1:54321')
  })
  it.each([
    'http://example.com',
    'https://user:password@example.com',
    'https://example.com/?token=secreto',
    'https://example.com/#token',
    'https://example.com/path',
  ])('rechaza URL insegura: %s', (url) => {
    expect(() =>
      readSupabaseConfig({
        VITE_SUPABASE_URL: url,
        VITE_SUPABASE_PUBLISHABLE_KEY: key,
      }),
    ).toThrow()
  })
  it.each(['sb_secret_NO_ES_UN_SECRETO_REAL', 'eyJ_NO_ES_UN_JWT_REAL'])(
    'rechaza clave secreta o legacy',
    (publishableKey) => {
      expect(() =>
        readSupabaseConfig({
          VITE_SUPABASE_URL: 'https://example.supabase.co',
          VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
        }),
      ).toThrow('publicable')
    },
  )
  it.each([
    'VITE_SUPABASE_SERVICE_ROLE_KEY',
    'VITE_TURNSTILE_SECRET_KEY',
    'VITE_SMTP_PASSWORD',
    'VITE_DATABASE_URL',
    'VITE_ACCESS_TOKEN',
  ])('rechaza la variable privilegiada %s', (name) => {
    expect(() => readSupabaseConfig({ [name]: 'NO_ES_REAL' })).toThrow(
      'secretos',
    )
  })
})
