import { readSupabaseConfig } from './config'

export function readTurnstileSiteKey(env: Record<string, unknown>): string {
  const key = String(env.VITE_TURNSTILE_SITE_KEY ?? '').trim()
  if (key && !/^[A-Za-z0-9_-]{3,100}$/.test(key))
    throw new Error('La clave pública de Turnstile no es válida.')
  return key
}

// Guardia de preparación, no sustituye verificar Auth, SMTP o CAPTCHA remotos.
export function validateProductionConfig(env: Record<string, unknown>) {
  const config = readSupabaseConfig(env)
  if (!config || new URL(config.url).protocol !== 'https:')
    throw new Error('Producción requiere Supabase remoto por HTTPS.')
  if (
    new URL(config.url).hostname.endsWith('.invalid') ||
    new URL(config.url).hostname === 'example.supabase.co'
  )
    throw new Error('Reemplaza la URL de ejemplo antes de publicar.')
  if (env.VITE_APP_MODE !== 'live')
    throw new Error('Producción requiere VITE_APP_MODE=live.')
  if (/SOLO_PRUEBA|REEMPLAZAR|EXAMPLE|DUMMY/i.test(config.publishableKey))
    throw new Error(
      'Reemplaza la clave publicable de ejemplo antes de publicar.',
    )
  const siteKey = readTurnstileSiteKey(env)
  if (!/^0x[A-Za-z0-9_-]{20,}$/.test(siteKey) || /^[123]x0{10,}/.test(siteKey))
    throw new Error(
      'Producción requiere una clave pública real de Turnstile, sin claves de prueba.',
    )
  if (!/\.supabase\.co$/.test(new URL(config.url).hostname))
    throw new Error(
      'Esta política CSP está preparada para el dominio estándar supabase.co. Revisa CSP antes de usar otro dominio.',
    )
}
