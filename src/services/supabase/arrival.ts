export function captureArrival(location: Location, history: History) {
  const current = new URL(location.href)
  const invitation = current.pathname === '/invitacion'
  const token = invitation ? current.hash.slice(1) : null
  const code =
    current.pathname === '/auth/callback'
      ? current.searchParams.get('code')
      : null
  const error =
    current.searchParams.has('error') || current.hash.includes('error=')
  const mode = current.searchParams.get('modo')
  // Antes de crear el cliente Auth o iniciar solicitudes. Nunca persistir el enlace.
  if (invitation || code || error)
    history.replaceState(null, '', current.pathname)
  return {
    invitation,
    token,
    code,
    error,
    mode,
    passwordSetup:
      current.pathname === '/auth/callback' &&
      current.searchParams.get('password') === 'setup',
    callback: current.pathname === '/auth/callback',
  }
}
