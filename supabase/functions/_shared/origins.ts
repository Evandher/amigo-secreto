export function readAllowedOrigins(
  raw: string | undefined,
  local: boolean,
): string[] {
  const values = (
    raw ??
    (local
      ? 'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'
      : '')
  )
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
  if (!values.length)
    throw new Error('Configura APP_ORIGINS antes de habilitar el acceso.')
  for (const value of values) {
    const url = new URL(value)
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (
      url.origin !== value ||
      url.username ||
      url.password ||
      url.hostname.includes('*') ||
      (!local && loopback) ||
      (url.protocol !== 'https:' &&
        !(local && loopback && url.protocol === 'http:'))
    )
      throw new Error(
        'APP_ORIGINS requiere orígenes exactos y HTTPS en producción.',
      )
  }
  return [...new Set(values)]
}
