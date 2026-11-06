import { useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Brand } from '../components/UI'
import type { BrowserClient } from '../services/supabase/access'
import { accessRequest, AccessError } from '../services/supabase/access'
import type { EventRow } from '../services/supabase/database.types'
import type { captureArrival } from '../services/supabase/arrival'
import { RealWorkspace } from './RealWorkspace'
import { AuthCaptcha } from '../components/AuthCaptcha'
import {
  requireCaptchaToken,
  turnstileSiteKey,
} from '../services/supabase/captcha'

export function AccessApp({
  client,
  arrival,
}: {
  client: BrowserClient | null
  arrival: ReturnType<typeof captureArrival>
}) {
  const [session, setSession] = useState<Session | null>(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false)
  const [error, setError] = useState(
      arrival.error
        ? 'El enlace de acceso no está disponible. Solicita uno nuevo.'
        : '',
    ),
    [message, setMessage] = useState('')
  const [events, setEvents] = useState<EventRow[]>([]),
    [selected, setSelected] = useState<string | null>(null)
  const [invitePending, setInvitePending] = useState(arrival.invitation)
  const [renewalRequired, setRenewalRequired] = useState(false)
  const [organizerLogin, setOrganizerLogin] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaReset, setCaptchaReset] = useState(0)
  const init = useRef<Promise<void> | null>(null)
  useEffect(() => {
    if (!client) {
      setLoading(false)
      return
    }
    let active = true
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, current) => {
      if (active) setSession(current)
    })
    init.current ??= (async () => {
      if (arrival.code) {
        const result = await client.auth.exchangeCodeForSession(arrival.code)
        if (result.error)
          throw new Error(
            'No pudimos verificar el enlace. Solicita uno nuevo desde este navegador.',
          )
        window.history.replaceState(null, '', '/?modo=real')
      }
      const { data, error: authError } = await client.auth.getSession()
      if (authError) throw new Error('No pudimos recuperar tu sesión.')
      if (data.session) {
        const verified = await client.auth.getUser()
        if (verified.error) {
          await client.auth.signOut({ scope: 'local' })
          return
        }
      }
    })()
    init.current
      .catch((e) => {
        if (active) setError(e.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [client, arrival.code])
  useEffect(() => {
    if (!client || !session || loading || invitePending) {
      setEvents([])
      return
    }
    let active = true
    accessRequest<EventRow[]>(client, 'list_events')
      .then((r) => {
        if (active) setEvents(r.data)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [client, session, loading, invitePending, selected])
  async function logout() {
    if (!client) return
    setBusy(true)
    setError('')
    const result = await client.auth.signOut({ scope: 'local' })
    if (result.error) {
      setSelected(null)
      setError(
        'No pudimos cerrar la sesión. Comprueba tu conexión e intenta de nuevo.',
      )
    } else {
      setSession(null)
      setSelected(null)
      setEvents([])
      setMessage('Sesión cerrada.')
      setInvitePending(false)
    }
    setBusy(false)
  }
  if (client && session && selected && !invitePending)
    return (
      <RealWorkspace
        key={selected}
        client={client}
        eventId={selected}
        back={() => setSelected(null)}
        logout={() => void logout()}
        logoutBusy={busy}
      />
    )
  return (
    <div>
      <header>
        <div className="header-inner">
          <Brand />
          <div className="header-actions">
            <a className="demo-pill" href="/?modo=demo">
              Explorar demo
            </a>
            {session && (
              <button
                className="text-button light-button"
                disabled={busy}
                onClick={() => void logout()}
              >
                Cerrar sesión
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="access-page">
        {error && (
          <p className="card access-error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="card" role="status">
            {message}
          </p>
        )}
        {!client ? (
          <section className="card">
            <h1>Tu familia, un pequeño secreto</h1>
            <p>El acceso privado todavía no está configurado en este equipo.</p>
            <a className="primary" href="/?modo=demo">
              Explorar la demo
            </a>
          </section>
        ) : loading ? (
          <section className="card" role="status">
            Recuperando tu sesión…
          </section>
        ) : invitePending ? (
          <section className="card">
            <span className="overline">UNA INVITACIÓN PARA TI</span>
            <h2>Ya eres parte de la ilusión</h2>
            <p>
              Canjea tu enlace personal para entrar. No necesitas crear una
              contraseña.
            </p>
            {(!session || (renewalRequired && session.user.is_anonymous)) && (
              <AuthCaptcha onToken={setCaptchaToken} resetKey={captchaReset} />
            )}
            <button
              className="primary"
              disabled={
                busy ||
                !arrival.token ||
                (!!turnstileSiteKey &&
                  (!session ||
                    (renewalRequired && session.user.is_anonymous)) &&
                  !captchaToken)
              }
              onClick={async () => {
                setBusy(true)
                setError('')
                try {
                  if (!arrival.token)
                    throw new Error(
                      'Abre el enlace completo que te envió el organizador.',
                    )
                  let current = await client.auth.getSession()
                  if (renewalRequired && current.data.session) {
                    if (!current.data.session.user.is_anonymous) {
                      await logout()
                      return
                    }
                    const signedOut = await client.auth.signOut({
                      scope: 'local',
                    })
                    if (signedOut.error)
                      throw new Error(
                        'No pudimos renovar tu sesión. Comprueba la conexión e intenta de nuevo.',
                      )
                    current = await client.auth.getSession()
                  }
                  if (!current.data.session) {
                    const login = await client.auth.signInAnonymously({
                      options: {
                        captchaToken: requireCaptchaToken(
                          turnstileSiteKey,
                          captchaToken,
                        ),
                      },
                    })
                    setCaptchaToken('')
                    setCaptchaReset((n) => n + 1)
                    if (login.error)
                      throw new Error(
                        'No pudimos iniciar tu acceso privado. Espera unos minutos e intenta de nuevo.',
                      )
                  }
                  const result = await accessRequest<{ event_id: string }>(
                    client,
                    'redeem_invitation',
                    { token: arrival.token },
                  )
                  window.history.replaceState(null, '', '/?modo=real')
                  setInvitePending(false)
                  setSelected(result.data.event_id)
                } catch (e) {
                  if (
                    e instanceof AccessError &&
                    e.code === 'session_renewal_required'
                  )
                    setRenewalRequired(true)
                  setError(
                    e instanceof Error
                      ? e.message
                      : 'No pudimos canjear la invitación.',
                  )
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy
                ? 'Preparando tu acceso…'
                : renewalRequired
                  ? session?.user.is_anonymous
                    ? 'Renovar mi acceso privado'
                    : 'Cerrar sesión para entrar de nuevo'
                  : 'Aceptar invitación privada'}
            </button>
            {renewalRequired && (
              <p>
                {session?.user.is_anonymous
                  ? 'Al renovar, otros intercambios abiertos en este navegador podrían pedirte también un enlace nuevo.'
                  : 'Cierra sesión, entra de nuevo con tu correo y vuelve a abrir la invitación que recibiste.'}
              </p>
            )}
            {!arrival.token && (
              <p>
                Este enlace está incompleto. Solicita al organizador uno nuevo.
              </p>
            )}
            <a className="text-button" href="/?modo=real">
              Volver a mis intercambios
            </a>
          </section>
        ) : !session || (session.user.is_anonymous && organizerLogin) ? (
          <section className="card">
            <span className="overline">BIENVENIDO A LA TRADICIÓN</span>
            <h1>Organiza un poco de magia</h1>
            <p>
              Entra con tu correo. Te enviaremos un enlace de acceso, sin
              contraseñas.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const email = String(
                  new FormData(e.currentTarget).get('email'),
                ).trim()
                setBusy(true)
                setError('')
                setMessage('')
                let verifiedCaptcha: string | undefined
                try {
                  verifiedCaptcha = requireCaptchaToken(
                    turnstileSiteKey,
                    captchaToken,
                  )
                } catch (e) {
                  setError((e as Error).message)
                  setBusy(false)
                  return
                }
                if (session?.user.is_anonymous) {
                  const out = await client.auth.signOut({ scope: 'local' })
                  if (out.error) {
                    setError(
                      'Cierra tu sesión antes de entrar como organizador.',
                    )
                    setBusy(false)
                    return
                  }
                }
                const result = await client.auth.signInWithOtp({
                  email,
                  options: {
                    emailRedirectTo: `${location.origin}/auth/callback`,
                    captchaToken: verifiedCaptcha,
                  },
                })
                setCaptchaToken('')
                setCaptchaReset((n) => n + 1)
                if (result.error)
                  setError(
                    'No pudimos enviar el enlace. Revisa tu correo y espera unos minutos antes de intentar de nuevo.',
                  )
                else
                  setMessage(
                    'Si el correo puede recibir acceso, encontrarás allí tu enlace. Ábrelo en este mismo navegador.',
                  )
                setBusy(false)
              }}
            >
              <label>
                Tu correo electrónico
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </label>
              <AuthCaptcha onToken={setCaptchaToken} resetKey={captchaReset} />
              <button
                className="primary"
                disabled={busy || (!!turnstileSiteKey && !captchaToken)}
              >
                {busy ? 'Enviando…' : 'Recibir mi enlace de acceso'}
              </button>
            </form>
            {session?.user.is_anonymous && (
              <button
                className="text-button"
                onClick={async () => {
                  try {
                    const result = await accessRequest<EventRow[]>(
                      client,
                      'list_events',
                    )
                    setEvents(result.data)
                  } catch (e) {
                    setError((e as Error).message)
                  }
                }}
              >
                Consultar mis intercambios
              </button>
            )}
          </section>
        ) : (
          <section className="card">
            <span className="overline">TUS TRADICIONES</span>
            <h2>Mis intercambios</h2>
            {events.length === 0 ? (
              <p>
                {session.user.is_anonymous
                  ? 'Para volver a tu intercambio, abre tu invitación personal o pide al organizador un enlace nuevo.'
                  : 'Aún no tienes eventos. Crea el primero e invita a tu familia.'}
              </p>
            ) : (
              events.map((ev) => (
                <button
                  className="event-list-item"
                  key={ev.id}
                  onClick={() => setSelected(ev.id)}
                >
                  <strong>{ev.name}</strong>
                  <span>
                    {ev.delivery_date} · USD {ev.budget}
                  </span>
                </button>
              ))
            )}
            {!session.user.is_anonymous && (
              <>
                <h3 className="create-event-title">Crear un intercambio</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const data = new FormData(e.currentTarget)
                    setBusy(true)
                    setError('')
                    try {
                      const result = await accessRequest<EventRow>(
                        client,
                        'create_event',
                        {
                          name: String(data.get('name')).trim(),
                          date: String(data.get('date')),
                          budget: Number(data.get('budget')),
                        },
                      )
                      setSelected(result.data.id)
                    } catch (e) {
                      setError((e as Error).message)
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  <label>
                    Nombre del evento
                    <input name="name" required minLength={3} maxLength={70} />
                  </label>
                  <label>
                    Fecha de entrega
                    <input name="date" type="date" required />
                  </label>
                  <label>
                    Presupuesto por regalo (USD)
                    <input
                      name="budget"
                      type="number"
                      min={1}
                      max={10000}
                      step="0.01"
                      defaultValue={35}
                      required
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    {busy ? 'Creando…' : 'Crear evento'}
                  </button>
                </form>
              </>
            )}
            {session.user.is_anonymous && (
              <button
                className="text-button"
                onClick={() => setOrganizerLogin(true)}
              >
                Quiero organizar un intercambio
              </button>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
