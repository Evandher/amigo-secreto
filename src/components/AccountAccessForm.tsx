import { useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { BrowserClient } from '../services/supabase/access'
import { AuthCaptcha } from './AuthCaptcha'
import {
  requireCaptchaToken,
  turnstileSiteKey,
} from '../services/supabase/captcha'

export function AccountAccessForm({
  client,
  session,
  invitation = false,
  passwordSetup = false,
  done,
}: {
  client: BrowserClient
  session: Session | null
  invitation?: boolean
  passwordSetup?: boolean
  done: () => void
}) {
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [captcha, setCaptcha] = useState('')
  const [reset, setReset] = useState(0)
  const upgrade = !!session?.user.is_anonymous
  const settingPassword =
    passwordSetup && !!session && !upgrade && !!session.user.email_confirmed_at
  const captchaRequired = !upgrade && !settingPassword
  const title = settingPassword
    ? 'Crea tu contraseña'
    : upgrade
      ? 'Guarda tu acceso para volver'
      : mode === 'register'
        ? 'Crea tu cuenta'
        : mode === 'recover'
          ? 'Recupera tu contraseña'
          : 'Entra a tu Amigo Secreto'
  return (
    <section className="card account-form">
      <h1>{title}</h1>
      <p>
        {upgrade
          ? 'Vincula este acceso a tu correo. Confírmalo y crea una contraseña para conservar tu participación desde cualquier dispositivo.'
          : 'Usa tu correo y contraseña para volver a tus intercambios.'}
      </p>
      {invitation && (
        <p>
          Tu invitación sigue pendiente. Si creas una cuenta, confirma tu correo
          y vuelve a abrir el enlace original para aceptarla.
        </p>
      )}
      {error && (
        <p role="alert" className="access-error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          const form = event.currentTarget
          const data = new FormData(form)
          const email = String(data.get('email') ?? '').trim()
          const password = String(data.get('password') ?? '')
          const confirmation = String(data.get('confirmation') ?? '')
          setBusy(true)
          setError('')
          setMessage('')
          try {
            if (
              (settingPassword || mode === 'register') &&
              !upgrade &&
              (password.length < 12 || password !== confirmation)
            )
              throw new Error(
                'Usa al menos 12 caracteres y repite la misma contraseña.',
              )
            const captchaToken = captchaRequired
              ? requireCaptchaToken(turnstileSiteKey, captcha)
              : undefined
            const callback = `${location.origin}/auth/callback`
            if (settingPassword) {
              const result = await client.auth.updateUser({ password })
              if (result.error)
                throw new Error(
                  'No pudimos guardar la contraseña. Solicita un enlace nuevo de recuperación e intenta de nuevo.',
                )
              form.reset()
              done()
            } else if (upgrade) {
              const result = await client.auth.updateUser(
                { email },
                { emailRedirectTo: `${callback}?password=setup` },
              )
              if (result.error)
                throw new Error(
                  'No pudimos vincular este correo. Si ya tienes cuenta, pide una invitación nueva y acéptala después de iniciar sesión con ella.',
                )
              setMessage(
                'Revisa tu correo y confirma la dirección desde este navegador. Después podrás crear tu contraseña. Conserva tu sesión actual hasta terminar.',
              )
            } else if (mode === 'recover') {
              const result = await client.auth.resetPasswordForEmail(email, {
                redirectTo: `${callback}?password=setup`,
                captchaToken,
              })
              if (result.error)
                throw new Error(
                  'No pudimos solicitar la recuperación. Espera unos minutos e intenta de nuevo.',
                )
              setMessage(
                'Si el correo tiene una cuenta, recibirás un enlace para crear una contraseña nueva. Ábrelo en este mismo navegador.',
              )
            } else if (mode === 'register') {
              const result = await client.auth.signUp({
                email,
                password,
                options: { emailRedirectTo: callback, captchaToken },
              })
              if (result.error)
                throw new Error(
                  'No pudimos crear la cuenta. Revisa los datos o usa la opción de recuperar contraseña si ya tenías una.',
                )
              form.reset()
              setMessage(
                'Revisa tu correo para confirmar tu cuenta. Después podrás entrar con tu correo y contraseña.',
              )
            } else {
              const result = await client.auth.signInWithPassword({
                email,
                password,
                options: { captchaToken },
              })
              if (result.error)
                throw new Error(
                  'No pudimos entrar. Comprueba el correo, la contraseña y la confirmación de tu cuenta.',
                )
              form.reset()
              done()
            }
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : 'No pudimos completar el acceso.',
            )
          } finally {
            setBusy(false)
            setCaptcha('')
            setReset((n) => n + 1)
          }
        }}
      >
        {!settingPassword && (
          <label>
            Correo electrónico
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
            />
          </label>
        )}
        {!upgrade && (settingPassword || mode !== 'recover') && (
          <label>
            Contraseña
            <input
              name="password"
              type="password"
              required
              minLength={settingPassword || mode === 'register' ? 12 : 1}
              maxLength={128}
              autoComplete={
                settingPassword || mode === 'register'
                  ? 'new-password'
                  : 'current-password'
              }
            />
          </label>
        )}
        {!upgrade && (settingPassword || mode === 'register') && (
          <label>
            Repite la contraseña
            <input
              name="confirmation"
              type="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
            />
          </label>
        )}
        {captchaRequired && (
          <AuthCaptcha onToken={setCaptcha} resetKey={reset} />
        )}
        <button
          className="primary"
          disabled={busy || (captchaRequired && !!turnstileSiteKey && !captcha)}
        >
          {busy
            ? 'Un momento…'
            : settingPassword
              ? 'Guardar contraseña'
              : upgrade
                ? 'Vincular mi correo'
                : mode === 'register'
                  ? 'Crear mi cuenta'
                  : mode === 'recover'
                    ? 'Recibir enlace de recuperación'
                    : 'Entrar'}
        </button>
      </form>
      {!upgrade && !settingPassword && (
        <div className="account-links">
          <button
            className="text-button"
            disabled={busy}
            onClick={() => {
              setMode(mode === 'register' ? 'login' : 'register')
              setError('')
              setMessage('')
            }}
          >
            {mode === 'register' ? 'Ya tengo cuenta' : 'Crear una cuenta'}
          </button>
          <button
            className="text-button"
            disabled={busy}
            onClick={() => {
              setMode(mode === 'recover' ? 'login' : 'recover')
              setError('')
              setMessage('')
            }}
          >
            {mode === 'recover' ? 'Volver a entrar' : 'Olvidé mi contraseña'}
          </button>
        </div>
      )}
    </section>
  )
}
