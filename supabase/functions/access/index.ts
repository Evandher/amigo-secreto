import { readInvitationMailConfig } from '../_shared/invitation-email.ts'
import { sendInvitationEmail } from '../_shared/send-invitation-email.ts'
import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import { solveDraw } from '../_shared/draw.ts'
import { readAllowedOrigins } from '../_shared/origins.ts'
import {
  createInvitationToken,
  hashToken,
  InputError,
  isUuid,
  validateCommand,
} from '../_shared/validation.ts'

const url = Deno.env.get('SUPABASE_URL')!
const publicKey = Deno.env.get('SUPABASE_ANON_KEY')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
let origins: string[] = []
try {
  origins = readAllowedOrigins(
    Deno.env.get('APP_ORIGINS'),
    new URL(url).protocol === 'http:',
  )
} catch {
  /* Configuración inválida: denegar todas las operaciones sin registrar valores. */
}
const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})
Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Pragma: 'no-cache',
    'Referrer-Policy': 'no-referrer',
    Vary: 'Origin',
    'Access-Control-Allow-Headers':
      'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
  if (origin && origins.includes(origin))
    headers['Access-Control-Allow-Origin'] = origin
  const response = (status: number, message: unknown) =>
    new Response(JSON.stringify(message), { status, headers })
  if (Deno.env.get('ACCESS_DISABLED') === 'true') {
    headers['Retry-After'] = '300'
    return response(503, {
      error:
        'Estamos haciendo una pausa de mantenimiento. Tus datos siguen guardados. Vuelve a intentar más tarde.',
    })
  }
  if (!origins.length)
    return response(503, {
      error: 'El acceso privado no está configurado. Contacta al organizador.',
    })
  if (origin && !origins.includes(origin))
    return response(403, { error: 'Origen no permitido.' })
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers })
  if (req.method !== 'POST')
    return response(405, { error: 'Método no admitido.' })
  try {
    const bearer = req.headers.get('authorization') ?? ''
    if (bearer.length > 8192 || !/^Bearer [^\s]+$/i.test(bearer))
      return response(401, { error: 'Inicia sesión para continuar.' })
    const jwt = bearer.slice(7)
    const scoped = createClient(url, publicKey, {
      global: { headers: { Authorization: bearer } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    // Firma/claims verificados y usuario vigente en Auth; no se decodifican JWT manualmente.
    const claimsResult = await scoped.auth.getClaims(jwt)
    const claims = claimsResult.data?.claims
    if (
      claimsResult.error ||
      !claims ||
      claims.role !== 'authenticated' ||
      !isUuid(claims.sub) ||
      !isUuid(claims.session_id)
    )
      return response(401, { error: 'Tu sesión terminó. Vuelve a entrar.' })
    const requestLimit = await admin.rpc('access_rate_limit', {
      p_actor: claims.sub,
      p_action: 'request',
      p_token_hash: null,
    })
    if (requestLimit.error)
      return response(503, {
        error: 'No pudimos comprobar los límites. Intenta más tarde.',
      })
    if (!requestLimit.data) {
      headers['Retry-After'] = '60'
      return response(429, {
        error:
          'Demasiadas solicitudes. Espera un minuto antes de volver a intentar.',
      })
    }
    const userResult = await scoped.auth.getUser(jwt)
    const user = userResult.data.user
    if (userResult.error || !user || claims.sub !== user.id)
      return response(401, { error: 'Tu sesión terminó. Vuelve a entrar.' })
    const reader = req.body?.getReader()
    if (!reader) return response(400, { error: 'Solicitud vacía.' })
    let size = 0,
      raw = ''
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > 32768) {
        await reader.cancel()
        return response(413, { error: 'El formulario es demasiado grande.' })
      }
      raw += decoder.decode(value, { stream: true })
    }
    raw += decoder.decode()
    let body: unknown
    try {
      body = JSON.parse(raw)
    } catch {
      return response(400, { error: 'Solicitud inválida.' })
    }
    const command = validateCommand(body)
    const email = command.data.email as string | undefined
    if (command.action !== 'send_account_setup') delete command.data.email
    let mailConfig: ReturnType<typeof readInvitationMailConfig> | undefined
    if (email) {
      try {
        mailConfig = readInvitationMailConfig(
          (name) => Deno.env.get(name),
          origins,
        )
      } catch {
        return response(503, {
          error:
            'El envío de invitaciones por correo todavía no está configurado. Puedes crear el enlace sin correo y compartirlo por WhatsApp.',
        })
      }
    }
    let token: string | undefined,
      tokenHash: string | null = null
    if (command.action === 'redeem_invitation') {
      tokenHash = await hashToken(command.data.token as string)
      command.data = { token_hash: tokenHash }
    }
    const limit = await admin.rpc('access_rate_limit', {
      p_actor: user.id,
      p_action:
        command.action === 'send_account_setup'
          ? 'issue_invitation'
          : command.action,
      p_token_hash: tokenHash,
    })
    if (limit.error)
      return response(503, {
        error: 'No pudimos comprobar los límites. Intenta más tarde.',
      })
    if (!limit.data) {
      const redeem = command.action === 'redeem_invitation'
      headers['Retry-After'] = redeem ? '900' : '3600'
      return response(429, {
        error: redeem
          ? 'Demasiados intentos. Espera 15 minutos antes de volver a intentar.'
          : 'Has creado muchas invitaciones. Espera una hora antes de volver a intentar.',
      })
    }
    if (['add_participant', 'issue_invitation'].includes(command.action)) {
      token = createInvitationToken()
      command.data.token_hash = await hashToken(token)
    }
    if (['draw_preview', 'draw_execute'].includes(command.action)) {
      const snapshot = await admin.rpc('access_command', {
        p_actor: user.id,
        p_session: claims.session_id,
        p_action: 'draw_snapshot',
        p_data: { event_id: command.data.event_id },
      })
      if (snapshot.error)
        return response(snapshot.error.code === '42501' ? 403 : 400, {
          error: 'No puedes preparar este sorteo.',
        })
      const graph = snapshot.data
      if (graph.published) return response(200, { data: graph })
      if (
        command.action === 'draw_execute' &&
        command.data.revision !== graph.revision
      )
        return response(409, {
          error:
            'Los participantes o las restricciones cambiaron. Revisa el sorteo de nuevo.',
        })
      const assignments = solveDraw(graph)
      if (command.action === 'draw_preview')
        return response(200, {
          data: {
            possible: assignments !== null,
            confirmed: graph.participants.length,
            active_restrictions: graph.restrictions.length,
            revision: graph.revision,
            published: false,
          },
        })
      if (!assignments)
        return response(422, {
          error:
            'No existe un sorteo válido. Revisa los confirmados y las restricciones.',
        })
      // Nunca devolver ni registrar el mapa calculado al organizador.
      command.action = 'draw_publish'
      command.data = {
        event_id: command.data.event_id,
        revision: graph.revision,
        request_id: command.data.request_id,
        assignments,
      }
    }
    const result = await admin.rpc('access_command', {
      p_actor: user.id,
      p_session: claims.session_id,
      p_action: command.action,
      p_data: command.data,
    })
    if (
      result.error?.code === '23505' &&
      command.action === 'send_account_setup'
    )
      return response(400, {
        error: 'Ese correo ya corresponde a otra persona de este intercambio.',
      })
    if (result.error)
      return response(result.error.code === '42501' ? 403 : 400, {
        error:
          result.error.code === '42501'
            ? 'No tienes acceso a esta operación.'
            : 'No se pudo guardar. Revisa los datos y el estado del evento.',
      })
    if (result.data?.error === 'session_renewal_required')
      return response(409, {
        error:
          'El organizador renovó tu invitación. Necesitas iniciar una sesión nueva para utilizarla.',
        code: 'session_renewal_required',
      })
    if (result.data?.error === 'draw_changed')
      return response(409, {
        error:
          'El evento cambió durante la preparación. Revisa el sorteo de nuevo.',
      })
    if (result.data?.error === 'invite_invalid')
      return response(400, {
        error: 'La invitación no está disponible. Solicita un enlace nuevo.',
      })
    const emailStatus =
      email && mailConfig && (token || command.action === 'send_account_setup')
        ? {
            email: {
              accepted: await sendInvitationEmail(
                mailConfig,
                email,
                result.data.name,
                token,
              ),
            },
          }
        : {}
    return response(200, {
      data: result.data,
      ...(token ? { token } : {}),
      ...emailStatus,
    })
  } catch (error) {
    // No registrar cuerpos, credenciales ni enlaces.
    return response(error instanceof InputError ? 400 : 503, {
      error:
        error instanceof InputError
          ? error.message
          : 'No pudimos completar la solicitud. Intenta de nuevo.',
    })
  }
})
