import { describe, it, expect } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import {
  validateProductionConfig,
  readTurnstileSiteKey,
} from '../../src/services/supabase/production'
import { requireCaptchaToken } from '../../src/services/supabase/captcha'
import { readAllowedOrigins } from '../../supabase/functions/_shared/origins'

// Configuración sintética; no son claves ni proyectos reales. No hay red en esta suite.
const ready = {
  VITE_SUPABASE_URL: 'https://syntheticproject.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_SYNTHETICCONFIGURATION',
  VITE_APP_MODE: 'live',
  VITE_TURNSTILE_SITE_KEY: '0x4SYNTHETICCONFIGURATIONONLY',
}
describe('guardia de publicación', () => {
  it('acepta la forma de configuración de producción sin contactar servicios', () =>
    expect(() => validateProductionConfig(ready)).not.toThrow())
  it.each([
    { VITE_SUPABASE_URL: 'http://localhost:54321' },
    { VITE_SUPABASE_URL: 'https://example.supabase.co' },
    { VITE_SUPABASE_URL: 'https://example.invalid' },
    { VITE_SUPABASE_URL: 'https://custom.example.com' },
    { VITE_APP_MODE: 'demo' },
    { VITE_TURNSTILE_SITE_KEY: '' },
    { VITE_TURNSTILE_SITE_KEY: 'REEMPLAZAR' },
    { VITE_TURNSTILE_SITE_KEY: '1x00000000000000000000AA' },
    { VITE_SUPABASE_SERVICE_ROLE_KEY: 'NO_REAL' },
    { VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_REEMPLAZAR' },
  ])('rechaza publicación incompleta o insegura %#', (patch) =>
    expect(() => validateProductionConfig({ ...ready, ...patch })).toThrow(),
  )
  it('rechaza clave CAPTCHA malformada', () =>
    expect(() =>
      readTurnstileSiteKey({ VITE_TURNSTILE_SITE_KEY: '<script>' }),
    ).toThrow())
})
describe('CORS exacto y cerrado en producción', () => {
  it('no permite la configuración vacía ni el fallback local en servidor remoto', () =>
    expect(() => readAllowedOrigins(undefined, false)).toThrow())
  it('conserva el desarrollo local con orígenes exactos', () =>
    expect(readAllowedOrigins(undefined, true)).toContain(
      'http://localhost:5173',
    ))
  it('acepta HTTPS y elimina duplicados', () =>
    expect(
      readAllowedOrigins(
        'https://familia.vercel.app,https://familia.vercel.app',
        false,
      ),
    ).toEqual(['https://familia.vercel.app']))
  it.each([
    '*',
    'https://*.vercel.app',
    'http://familia.vercel.app',
    'https://familia.vercel.app/',
    'https://familia.vercel.app/auth/callback',
    'https://user:pass@familia.vercel.app',
    'https://localhost',
    'https://familia.vercel.app?token=x',
  ])('rechaza origen %s', (origin) =>
    expect(() => readAllowedOrigins(origin, false)).toThrow(),
  )
})
describe('contrato CAPTCHA con el SDK oficial (transporte controlado)', () => {
  it('bloquea la petición si falta token y permite local sin CAPTCHA', () => {
    expect(() => requireCaptchaToken('site-key', '')).toThrow('verificación')
    expect(requireCaptchaToken('', '')).toBeUndefined()
  })
  it('envía el token a Auth para correo PKCE y acceso anónimo', async () => {
    const bodies: Record<string, unknown>[] = []
    const client = createClient(
      ready.VITE_SUPABASE_URL,
      ready.VITE_SUPABASE_PUBLISHABLE_KEY,
      {
        auth: {
          flowType: 'pkce',
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: {
          fetch: async (_input, init) => {
            bodies.push(JSON.parse(String(init?.body)))
            return new Response(
              JSON.stringify({
                error: 'captcha_failed',
                msg: 'Transporte de prueba sin Auth remoto',
              }),
              { status: 400, headers: { 'Content-Type': 'application/json' } },
            )
          },
        },
      },
    )
    await client.auth.signInWithOtp({
      email: 'prueba@example.test',
      options: {
        emailRedirectTo: 'https://familia.vercel.app/auth/callback',
        captchaToken: 'TOKEN_SOLO_PRUEBA',
      },
    })
    await client.auth.signInAnonymously({
      options: { captchaToken: 'TOKEN_SOLO_PRUEBA' },
    })
    expect(bodies).toHaveLength(2)
    for (const body of bodies)
      expect(body.gotrue_meta_security).toEqual({
        captcha_token: 'TOKEN_SOLO_PRUEBA',
      })
    expect(bodies[0].code_challenge_method).toBe('s256')
  })
})
