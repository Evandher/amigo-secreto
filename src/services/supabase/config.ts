export type SupabasePublicConfig = { url: string; publishableKey: string }

// Validación de configuración pública; no verifica JWT ni sustituye autorización.
export function readSupabaseConfig(
  env: Record<string, unknown>,
): SupabasePublicConfig | null {
  if (
    Object.keys(env).some(
      (key) =>
        key.startsWith('VITE_') &&
        /SERVICE_ROLE|SECRET|PASSWORD|DATABASE_URL|SMTP|ACCESS_TOKEN|PRIVATE_KEY/i.test(
          key,
        ),
    )
  ) {
    throw new Error(
      'Los secretos de servidor no pertenecen a la configuración del frontend.',
    )
  }
  const url = String(env.VITE_SUPABASE_URL ?? '').trim()
  const publishableKey = String(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()
  if (!url && !publishableKey) return null
  if (!url || !publishableKey)
    throw new Error('La configuración pública de Supabase está incompleta.')
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('La URL pública de Supabase no es válida.')
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
  if (
    (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    parsed.pathname !== '/'
  ) {
    throw new Error(
      'Supabase requiere una URL HTTPS, o HTTP exclusivamente en localhost.',
    )
  }
  // Solo claves publicables modernas; rechaza JWT legacy y claves secretas por diseño.
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
    throw new Error(
      'Usa una clave publicable sb_publishable_; nunca una clave secreta o service_role.',
    )
  }
  return { url: parsed.origin, publishableKey }
}
