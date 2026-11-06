import { readTurnstileSiteKey } from './production'

export type Turnstile = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string
      language: string
      size: string
      theme: string
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    },
  ) => string
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: Turnstile
  }
}
let loading: Promise<Turnstile> | undefined
export const turnstileSiteKey = readTurnstileSiteKey({
  VITE_TURNSTILE_SITE_KEY: import.meta.env.VITE_TURNSTILE_SITE_KEY,
})

export function requireCaptchaToken(siteKey: string, token: string) {
  if (siteKey && !token)
    throw new Error('Completa la verificación de seguridad antes de continuar.')
  return token || undefined
}

export function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    script.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    const fail = () => {
      clearTimeout(timer)
      script.remove()
      loading = undefined
      reject(
        new Error(
          'No pudimos cargar la verificación. Revisa tu conexión o el bloqueador de contenido.',
        ),
      )
    }
    const timer = setTimeout(fail, 15000)
    script.onload = () => {
      if (!window.turnstile) {
        fail()
        return
      }
      clearTimeout(timer)
      resolve(window.turnstile)
    }
    script.onerror = fail
    document.head.appendChild(script)
  })
  return loading
}
