import { useEffect, useRef, useState } from 'react'
import { loadTurnstile, turnstileSiteKey } from '../services/supabase/captcha'

export function AuthCaptcha({
  onToken,
  resetKey,
}: {
  onToken: (token: string) => void
  resetKey: number
}) {
  const container = useRef<HTMLDivElement>(null)
  const callback = useRef(onToken)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [compact, setCompact] = useState<boolean | null>(null)
  useEffect(() => {
    if (!turnstileSiteKey || !container.current) return
    const observer = new ResizeObserver((entries) =>
      setCompact(entries[0].contentRect.width < 300),
    )
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    callback.current = onToken
  }, [onToken])
  useEffect(() => {
    if (!turnstileSiteKey || compact === null) return
    let active = true,
      widget: string | undefined,
      remove: ((id: string) => void) | undefined
    callback.current('')
    setError('')
    loadTurnstile()
      .then((api) => {
        if (!active || !container.current) return
        remove = (id) => api.remove(id)
        widget = api.render(container.current, {
          sitekey: turnstileSiteKey,
          language: 'es',
          size: compact ? 'compact' : 'flexible',
          theme: 'light',
          callback: (token) => {
            if (active) {
              setError('')
              callback.current(token)
            }
          },
          'expired-callback': () => {
            if (active) {
              callback.current('')
              setError('La verificación venció. Vuelve a verificar.')
            }
          },
          'error-callback': () => {
            if (active) {
              callback.current('')
              setError('No pudimos verificarte. Intenta de nuevo.')
            }
          },
        })
      })
      .catch(() => {
        if (active)
          setError(
            'No pudimos cargar la verificación. Revisa tu conexión y vuelve a intentar.',
          )
      })
    return () => {
      active = false
      if (widget !== undefined) remove?.(widget)
    }
  }, [resetKey, retry, compact])
  if (!turnstileSiteKey) return null
  return (
    <div className="auth-captcha">
      <div ref={container} aria-label="Verificación de seguridad" />
      {error && (
        <>
          <p role="alert">{error}</p>
          <button
            className="text-button"
            type="button"
            onClick={() => setRetry((n) => n + 1)}
          >
            Reintentar verificación
          </button>
        </>
      )}
    </div>
  )
}
