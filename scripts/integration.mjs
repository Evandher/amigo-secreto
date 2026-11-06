// Integración REAL, solo contra la pila local. No usa PGlite ni mocks de Auth.
import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID, createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
const local = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
assert.ok(
  new URL(local.API_URL).hostname === '127.0.0.1',
  'La suite solo se ejecuta en Supabase local',
)
const admin = createClient(local.API_URL, local.SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const users = [],
  eventIds = []
const sql = (query) =>
  execFileSync(
    'docker',
    [
      'exec',
      'supabase_db_amigo-secreto',
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      query,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim()
const uuid = (value) => {
  assert.ok(/^[0-9a-f-]{36}$/i.test(value), 'UUID de prueba válido')
  return `'${value}'::uuid`
}
function client(pkce = false) {
  const memory = new Map()
  return createClient(local.API_URL, local.PUBLISHABLE_KEY, {
    auth: {
      flowType: pkce ? 'pkce' : 'implicit',
      persistSession: pkce,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: (k) => memory.get(k) ?? null,
        setItem: (k, v) => {
          memory.set(k, v)
        },
        removeItem: (k) => {
          memory.delete(k)
        },
      },
    },
  })
}
async function call(c, action, data = {}) {
  const s = await c.auth.getSession()
  const response = await fetch(`${local.API_URL}/functions/v1/access`, {
    method: 'POST',
    headers: {
      apikey: local.PUBLISHABLE_KEY,
      Authorization: `Bearer ${s.data.session?.access_token ?? 'invalid'}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, data }),
  })
  const body = await response.json()
  return { status: response.status, body, headers: response.headers }
}
async function ok(c, action, data = {}) {
  const result = await call(c, action, data)
  assert.equal(
    result.status,
    200,
    `Operación ${action}: ${result.body.error ?? 'respuesta válida'}`,
  )
  return result.body
}
let checks = 0
function pass(name) {
  checks++
  console.log(`✓ ${name}`)
}
async function anonymous() {
  const c = client()
  const result = await c.auth.signInAnonymously()
  assert.ok(!result.error, 'Auth anónimo real disponible')
  users.push(result.data.user.id)
  return c
}
try {
  // PKCE por correo a Mailpit: se consume el enlace real sin imprimirlo ni guardarlo.
  const org = client(true),
    email = `fase3-${randomUUID()}@example.test`
  const sent = await org.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: 'http://localhost:5173/auth/callback' },
  })
  assert.ok(
    !sent.error,
    'Auth debe enviar el correo de acceso al servidor local',
  )
  let link
  for (let attempt = 0; attempt < 40 && !link; attempt++) {
    const list = await (
      await fetch(`${local.MAILPIT_URL}/api/v1/messages`)
    ).json()
    const message = list.messages.find((m) =>
      m.To?.some((to) => to.Address === email),
    )
    if (message) {
      assert.equal(
        message.Subject,
        'Confirma tu correo en Amigo Secreto',
        'La plantilla de confirmación debe estar en español',
      )
      const content = await (
        await fetch(`${local.MAILPIT_URL}/api/v1/message/${message.ID}`)
      ).json()
      const candidates =
        `${content.HTML ?? ''} ${content.Text ?? ''}`.match(
          /https?:\/\/[^\s"<>]+/g,
        ) ?? []
      link = candidates
        .map((v) => v.replaceAll('&amp;', '&'))
        .find((v) => v.includes('/auth/v1/verify?'))
    }
    if (!link) await new Promise((resolve) => setTimeout(resolve, 150))
  }
  assert.ok(link, 'El correo de prueba debe contener el enlace de verificación')
  const verification = await fetch(link, { redirect: 'manual' })
  const code = new URL(verification.headers.get('location')).searchParams.get(
    'code',
  )
  assert.ok(code, 'El enlace usa un código PKCE')
  const exchange = await org.auth.exchangeCodeForSession(code)
  assert.ok(
    !exchange.error && exchange.data.user?.email_confirmed_at,
    'PKCE confirma el correo y crea una sesión oficial',
  )
  users.push(exchange.data.user.id)
  pass('Organizador: correo local, verificación y canje PKCE reales')

  const other = client(),
    password = randomBytes(24).toString('hex')
  const made = await admin.auth.admin.createUser({
    email: `aislamiento-${randomUUID()}@example.test`,
    password,
    email_confirm: true,
  })
  assert.ok(!made.error, 'Segundo organizador de prueba')
  users.push(made.data.user.id)
  assert.ok(
    !(
      await other.auth.signInWithPassword({
        email: made.data.user.email,
        password,
      })
    ).error,
  )
  const date = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  const event = (
    await ok(org, 'create_event', {
      name: 'Integración local Fase 3',
      date,
      budget: 35,
    })
  ).data
  eventIds.push(event.id)
  const otherEvent = (
    await ok(other, 'create_event', {
      name: 'Otro evento aislado',
      date,
      budget: 40,
    })
  ).data
  eventIds.push(otherEvent.id)
  assert.equal(
    (await call(other, 'workspace', { event_id: event.id })).status,
    403,
  )
  assert.equal(
    (await call(org, 'workspace', { event_id: otherEvent.id })).status,
    403,
  )
  await ok(org, 'edit_event', {
    event_id: event.id,
    name: 'Integración local actualizada',
    date,
    budget: 36,
  })
  pass('Crear y editar eventos, con aislamiento entre organizadores')

  const invited = await ok(org, 'add_participant', {
    event_id: event.id,
    name: 'Participante local uno',
  })
  assert.ok(
    /^[a-f0-9]{64}$/.test(invited.token),
    'Token criptográfico de 256 bits',
  )
  const participantId = invited.data.participant_id
  const digest = createHash('sha256').update(invited.token).digest('hex')
  assert.equal(
    sql(
      `select (token_hash='${digest}')::text from private.invitations where participant_id=${uuid(participantId)}`,
    ),
    'true',
  )
  pass(
    'Invitación individual: solo hash en PostgreSQL y vigencia de siete días',
  )
  assert.equal(
    sql(
      `select (expires_at-created_at=interval '7 days')::text from private.invitations where participant_id=${uuid(participantId)}`,
    ),
    'true',
  )

  const first = await anonymous(),
    second = await anonymous()
  assert.equal(
    (await call(first, 'workspace', { event_id: event.id })).status,
    403,
  )
  assert.equal(
    (
      await call(first, 'create_event', {
        name: 'No permitido',
        date,
        budget: 30,
      })
    ).status,
    403,
  )
  const races = await Promise.all([
    call(first, 'redeem_invitation', { token: invited.token }),
    call(second, 'redeem_invitation', { token: invited.token }),
  ])
  assert.equal(
    races.filter((r) => r.status === 200).length,
    1,
    'Solo un canje concurrente puede ganar',
  )
  assert.equal(races.filter((r) => r.status === 400).length, 1)
  let participant = races[0].status === 200 ? first : second
  const outsider = participant === first ? second : first
  const scope = (await ok(participant, 'workspace', { event_id: event.id }))
    .data
  assert.equal(scope.people.length, 1)
  assert.equal(scope.participant_id, participantId)
  assert.equal(
    races.find((r) => r.status === 200).headers.get('cache-control'),
    'no-store',
  )
  assert.equal(
    (await call(participant, 'workspace', { event_id: otherEvent.id })).status,
    403,
  )
  pass(
    'Auth anónimo real, canje único concurrente e identidad derivada de sesión',
  )
  assert.equal(
    sql(
      `select (s.expires_at=((e.delivery_date+2)::timestamp at time zone e.time_zone))::text from private.participant_sessions s join public.events e on e.id=s.event_id where s.participant_id=${uuid(participantId)} and s.revoked_at is null`,
    ),
    'true',
  )
  await ok(org, 'edit_event', {
    event_id: event.id,
    name: 'Integración local actualizada',
    date: new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10),
    budget: 36,
  })
  assert.equal(
    sql(
      `select (expires_at=created_at+interval '90 days')::text from private.participant_sessions where participant_id=${uuid(participantId)} and revoked_at is null`,
    ),
    'true',
  )
  await ok(org, 'edit_event', {
    event_id: event.id,
    name: 'Integración local actualizada',
    date,
    budget: 36,
  })
  pass(
    'Autorización hasta terminar el día posterior al evento y límite absoluto de 90 días',
  )
  await ok(participant, 'confirm_participation', { event_id: event.id })
  await ok(participant, 'confirm_participation', { event_id: event.id })
  assert.equal(
    (await call(org, 'confirm_participation', { event_id: event.id })).status,
    403,
  )
  await ok(participant, 'save_wishes', {
    event_id: event.id,
    wishes: [{ description: 'Deseo local', url: 'https://example.com/regalo' }],
  })
  assert.equal(
    (await ok(org, 'workspace', { event_id: event.id })).data.wishes.length,
    0,
  )
  assert.equal(
    (
      await call(participant, 'save_wishes', {
        event_id: event.id,
        wishes: [{ description: 'Rechazar', url: 'javascript:alert(1)' }],
      })
    ).status,
    400,
  )
  pass('Confirmación propia, deseos privados y validación de entradas')
  assert.ok(
    (
      await participant.rpc('access_command', {
        p_actor: exchange.data.user.id,
        p_session: randomUUID(),
        p_action: 'list_events',
      })
    ).error,
    'RPC privilegiada inaccesible desde cliente',
  )
  assert.ok(
    (
      await participant
        .from('participants')
        .insert({ event_id: event.id, name: 'Intruso' })
    ).error,
    'Escritura directa bloqueada',
  )
  const spoof = await fetch(`${local.API_URL}/functions/v1/access`, {
    method: 'POST',
    headers: {
      apikey: local.PUBLISHABLE_KEY,
      Authorization: 'Bearer invalid',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'list_events' }),
  })
  assert.equal(spoof.status, 401)
  const extra = await call(participant, 'confirm_participation', {
    event_id: event.id,
    participant_id: randomUUID(),
  })
  assert.equal(extra.status, 400)
  const evil = await fetch(`${local.API_URL}/functions/v1/access`, {
    method: 'POST',
    headers: { Origin: 'https://untrusted.example' },
  })
  assert.equal(evil.status, 403)
  pass(
    'JWT inválido, IDs manipulados, CORS y RPC/escrituras directas rechazados',
  )

  const ids = [participantId]
  let secondToken
  for (let n = 2; n <= 6; n++) {
    const entry = await ok(org, 'add_participant', {
      event_id: event.id,
      name: `Participante local ${n}`,
    })
    ids.push(entry.data.participant_id)
    if (n === 2) secondToken = entry.token
  }
  assert.equal(
    (await call(participant, 'redeem_invitation', { token: secondToken }))
      .status,
    400,
  )
  await ok(outsider, 'redeem_invitation', { token: secondToken })
  pass(
    'Una identidad no representa a dos personas del mismo evento; el intento no consume la invitación',
  )
  const removable = await ok(org, 'add_participant', {
    event_id: event.id,
    name: 'Persona de prueba para quitar',
  })
  await ok(org, 'remove_participant', {
    event_id: event.id,
    participant_id: removable.data.participant_id,
  })
  await ok(org, 'add_restriction', {
    event_id: event.id,
    first: ids[0],
    second: ids[1],
  })
  assert.equal(
    (
      await call(participant, 'add_restriction', {
        event_id: event.id,
        first: ids[0],
        second: ids[1],
      })
    ).status,
    403,
  )
  const restriction = (await ok(org, 'workspace', { event_id: event.id })).data
    .restrictions[0]
  await ok(org, 'remove_restriction', {
    event_id: event.id,
    restriction_id: restriction.id,
  })
  await ok(org, 'rename_participant', {
    event_id: event.id,
    participant_id: ids[1],
    name: 'Nombre actualizado local',
  })
  pass('Administración y restricciones limitadas al organizador')

  const newInvite = await ok(org, 'issue_invitation', {
    event_id: event.id,
    participant_id: participantId,
  })
  assert.equal(
    (await call(participant, 'workspace', { event_id: event.id })).status,
    403,
  )
  assert.equal(
    (await call(outsider, 'redeem_invitation', { token: invited.token }))
      .status,
    400,
  )
  const revokedParticipant = participant
  const renewal = await call(revokedParticipant, 'redeem_invitation', {
    token: newInvite.token,
  })
  assert.equal(renewal.status, 409)
  assert.equal(renewal.body.code, 'session_renewal_required')
  participant = await anonymous()
  await ok(participant, 'redeem_invitation', { token: newInvite.token })
  assert.equal(
    (await call(revokedParticipant, 'workspace', { event_id: event.id }))
      .status,
    403,
  )
  assert.equal(
    (await ok(participant, 'workspace', { event_id: event.id })).data.people[0]
      .status,
    'confirmed',
  )
  pass('Reemisión revoca sesiones anteriores y conserva la confirmación')
  pass('Aceptar el enlace nuevo no devuelve permisos a la sesión anterior')

  const expired = await ok(org, 'issue_invitation', {
    event_id: event.id,
    participant_id: ids[1],
  })
  sql(
    `update private.invitations set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where token_hash='${createHash('sha256').update(expired.token).digest('hex')}'`,
  )
  assert.equal(
    (await call(outsider, 'redeem_invitation', { token: expired.token }))
      .status,
    400,
  )
  pass('Invitaciones expiradas no se pueden canjear')

  const limited = await anonymous(),
    badToken = randomBytes(32).toString('hex')
  for (let n = 0; n < 5; n++)
    assert.equal(
      (await call(limited, 'redeem_invitation', { token: badToken })).status,
      400,
    )
  const denied = await call(limited, 'redeem_invitation', { token: badToken })
  assert.equal(denied.status, 429)
  assert.equal(denied.headers.get('retry-after'), '900')
  pass(
    'Límite persistente: cinco intentos y bloqueo posterior incluso tras canjes fallidos',
  )

  const early = (await ok(org, 'draw_preview', { event_id: event.id })).data
  assert.equal(
    early.possible,
    false,
    'Los no confirmados no entran en el cálculo',
  )
  assert.equal(
    (await call(participant, 'draw_preview', { event_id: event.id })).status,
    403,
  )
  assert.equal(
    (
      await call(other, 'draw_execute', {
        event_id: event.id,
        revision: 'a'.repeat(32),
        request_id: randomUUID(),
        confirmed: true,
      })
    ).status,
    403,
  )
  assert.equal(
    (
      await call(org, 'draw_execute', {
        event_id: event.id,
        revision: 'a'.repeat(32),
        request_id: randomUUID(),
        confirmed: false,
      })
    ).status,
    400,
  )
  assert.equal(
    (await call(org, 'draw_publish', { event_id: event.id, assignments: [] }))
      .status,
    400,
  )
  pass(
    'Sorteo reservado al organizador verificado; confirmación explícita y sin mapas de cliente',
  )
  sql(`update public.participants set status='confirmed',confirmed_at=now() where event_id=${uuid(event.id)};
    insert into public.participants(event_id,name) values(${uuid(event.id)},'Pendiente excluido');
    insert into public.wishes(event_id,participant_id,slot,description) select event_id,id,2,'Deseo privado '||name from public.participants where event_id=${uuid(event.id)} and status='confirmed';`)
  const preview = (await ok(org, 'draw_preview', { event_id: event.id })).data
  assert.equal(preview.confirmed, 6)
  assert.equal(preview.possible, true)
  assert.ok(
    !JSON.stringify(preview).includes('giver_id') &&
      !JSON.stringify(preview).includes('recipient_id'),
  )
  await ok(org, 'add_restriction', {
    event_id: event.id,
    first: ids[0],
    second: ids[1],
  })
  assert.equal(
    (
      await call(org, 'draw_execute', {
        event_id: event.id,
        revision: preview.revision,
        request_id: randomUUID(),
        confirmed: true,
      })
    ).status,
    409,
  )
  assert.equal(
    sql(
      `select count(*) from public.assignments where event_id=${uuid(event.id)}`,
    ),
    '0',
  )
  pass('Revisión obsoleta rechazada sin resultados parciales')
  const ready = (await ok(org, 'draw_preview', { event_id: event.id })).data
  assert.equal(ready.active_restrictions, 1)
  const requestId = randomUUID()
  const concurrent = await Promise.all(
    Array.from({ length: 4 }, (_, i) =>
      call(org, 'draw_execute', {
        event_id: event.id,
        revision: ready.revision,
        request_id: i < 2 ? requestId : randomUUID(),
        confirmed: true,
      }),
    ),
  )
  assert.ok(
    concurrent.every((r) => r.status === 200 && r.body.data.published === true),
    'Todos los reintentos observan una publicación única',
  )
  assert.equal(
    sql(
      `select count(*) from private.draw_publications where event_id=${uuid(event.id)}`,
    ),
    '1',
  )
  assert.equal(
    sql(
      `select count(*)||':'||count(distinct giver_id)||':'||count(distinct recipient_id) from public.assignments where event_id=${uuid(event.id)}`,
    ),
    '6:6:6',
  )
  assert.equal(
    sql(
      `select count(*) from public.assignments a join public.participants p on p.id=a.giver_id or p.id=a.recipient_id where a.event_id=${uuid(event.id)} and (a.giver_id=a.recipient_id or p.status<>'confirmed')`,
    ),
    '0',
  )
  assert.equal(
    sql(
      `select count(*) from public.assignments where event_id=${uuid(event.id)} and least(giver_id,recipient_id)=least(${uuid(ids[0])},${uuid(ids[1])}) and greatest(giver_id,recipient_id)=greatest(${uuid(ids[0])},${uuid(ids[1])})`,
    ),
    '0',
  )
  pass(
    'Sorteo real de seis confirmados: concurrencia, idempotencia, unicidad y exclusión de pendientes',
  )
  for (const [action, data] of [
    ['add_participant', { name: 'No permitido' }],
    ['remove_participant', { participant_id: ids[0] }],
    ['rename_participant', { participant_id: ids[0], name: 'No permitido' }],
    ['add_restriction', { first: ids[2], second: ids[3] }],
  ])
    assert.equal(
      (await call(org, action, { event_id: event.id, ...data })).status,
      400,
    )
  const secret = (await ok(participant, 'my_result', { event_id: event.id }))
    .data
  assert.ok(secret.recipient?.name)
  assert.ok(secret.recipient.wishes.length >= 1)
  assert.equal(
    (await ok(org, 'my_result', { event_id: event.id })).data.recipient,
    null,
  )
  assert.equal(
    (
      await call(participant, 'my_result', {
        event_id: event.id,
        participant_id: ids[1],
      })
    ).status,
    400,
  )
  assert.equal(
    (await call(other, 'my_result', { event_id: event.id })).status,
    403,
  )
  const ownRow = (await participant.from('assignments').select('*')).data
  assert.equal(ownRow.length, 1)
  const desired = sql(
    `select name from public.participants where id=${uuid(ownRow[0].recipient_id)}`,
  )
  assert.equal(secret.recipient.name, desired)
  assert.ok(
    !(await participant.from('wishes').select('participant_id')).data.some(
      (w) =>
        ![participantId, ownRow[0].recipient_id].includes(w.participant_id),
    ),
  )
  assert.ok(!(await participant.auth.refreshSession()).error)
  const resumed = client(),
    persisted = (await participant.auth.getSession()).data.session
  assert.ok(
    !(
      await resumed.auth.setSession({
        access_token: persisted.access_token,
        refresh_token: persisted.refresh_token,
      })
    ).error,
  )
  assert.deepEqual(
    (await ok(resumed, 'my_result', { event_id: event.id })).data,
    secret,
  )
  pass(
    'Resultado propio y deseos privados; recuperación mediante sesión oficial tras publicación',
  )

  // Evento grande aislado: fixture de confirmaciones; el sorteo se llama por HTTP real.
  const big = (
    await ok(other, 'create_event', {
      name: 'Integración sorteo quince',
      date,
      budget: 35,
    })
  ).data
  eventIds.push(big.id)
  const bigIds = Array.from({ length: 15 }, () => randomUUID())
  sql(
    `insert into public.participants(id,event_id,name,status,confirmed_at) values ${bigIds.map((id, i) => `(${uuid(id)},${uuid(big.id)},'Persona local ${i}','confirmed',now())`).join(',')}`,
  )
  const bigPreview = (await ok(other, 'draw_preview', { event_id: big.id }))
    .data
  const otherClaims = (await other.auth.getClaims()).data.claims
  const invalid = bigIds.map((id, i) => ({
    giver_id: id,
    recipient_id: bigIds[(i + 1) % 15],
  }))
  invalid[14].recipient_id = bigIds[14]
  const failed = await admin.rpc('access_command', {
    p_actor: otherClaims.sub,
    p_session: otherClaims.session_id,
    p_action: 'draw_publish',
    p_data: {
      event_id: big.id,
      revision: bigPreview.revision,
      request_id: randomUUID(),
      assignments: invalid,
    },
  })
  assert.ok(failed.error, 'Una fila inválida revierte las anteriores')
  assert.equal(
    sql(
      `select status||':'||(select count(*) from public.assignments where event_id=${uuid(big.id)})||':'||(select count(*) from private.draw_publications where event_id=${uuid(big.id)}) from public.events where id=${uuid(big.id)}`,
    ),
    'draft:0:0',
  )
  pass(
    'Fallo de una fila revierte asignaciones, estado y registro de publicación en PostgreSQL real',
  )
  // Imposibilidad de Hall: ocho personas solo tienen siete posibles destinatarios.
  sql(
    `insert into public.restrictions(event_id,participant_low,participant_high) values ${bigIds
      .slice(0, 8)
      .flatMap((a, i) =>
        bigIds
          .slice(i + 1, 8)
          .map(
            (b) =>
              `(${uuid(big.id)},least(${uuid(a)},${uuid(b)}),greatest(${uuid(a)},${uuid(b)}))`,
          ),
      )
      .join(',')}`,
  )
  const impossible = (await ok(other, 'draw_preview', { event_id: big.id }))
    .data
  assert.equal(impossible.possible, false)
  assert.equal(
    (
      await call(other, 'draw_execute', {
        event_id: big.id,
        revision: impossible.revision,
        request_id: randomUUID(),
        confirmed: true,
      })
    ).status,
    422,
  )
  assert.equal(
    sql(
      `select count(*) from public.assignments where event_id=${uuid(big.id)}`,
    ),
    '0',
  )
  pass('Restricciones globalmente imposibles detectadas sin publicar')
  sql(
    `delete from public.restrictions where event_id=${uuid(big.id)}; insert into public.restrictions(event_id,participant_low,participant_high) values(${uuid(big.id)},least(${uuid(bigIds[0])},${uuid(bigIds[2])}),greatest(${uuid(bigIds[0])},${uuid(bigIds[2])}))`,
  )
  const largeReady = (await ok(other, 'draw_preview', { event_id: big.id }))
    .data
  await ok(other, 'draw_execute', {
    event_id: big.id,
    revision: largeReady.revision,
    request_id: randomUUID(),
    confirmed: true,
  })
  assert.equal(
    sql(
      `select count(*)||':'||count(distinct giver_id)||':'||count(distinct recipient_id) from public.assignments where event_id=${uuid(big.id)}`,
    ),
    '15:15:15',
  )
  pass('Sorteo real de quince con restricciones compatibles')
  const before = sql(
    `select md5(string_agg(id::text||giver_id::text||recipient_id::text,',' order by id)) from public.assignments where event_id=${uuid(event.id)}`,
  )
  await ok(org, 'draw_execute', {
    event_id: event.id,
    revision: ready.revision,
    request_id: requestId,
    confirmed: true,
  })
  await ok(org, 'draw_execute', {
    event_id: event.id,
    revision: ready.revision,
    request_id: randomUUID(),
    confirmed: true,
  })
  assert.equal(
    sql(
      `select md5(string_agg(id::text||giver_id::text||recipient_id::text,',' order by id)) from public.assignments where event_id=${uuid(event.id)}`,
    ),
    before,
  )
  pass(
    'Reintentos posteriores con la misma u otra clave no repiten ni alteran el sorteo',
  )
  assert.equal((await org.from('assignments').select('*')).data.length, 0)
  assert.equal(
    (await participant.from('assignments').select('*')).data.length,
    1,
  )
  const publishedInvite = await ok(org, 'issue_invitation', {
    event_id: event.id,
    participant_id: participantId,
  })
  assert.equal(
    sql(
      `select md5(string_agg(id::text||giver_id::text||recipient_id::text,',' order by id)) from public.assignments where event_id=${uuid(event.id)}`,
    ),
    before,
  )
  assert.equal(
    (await participant.from('assignments').select('*')).data.length,
    0,
  )
  pass(
    'Reemitir tras publicación conserva todas las asignaciones y revoca su lectura anterior',
  )
  const previous = participant
  participant = await anonymous()
  await ok(participant, 'redeem_invitation', { token: publishedInvite.token })
  assert.deepEqual(
    (await ok(participant, 'my_result', { event_id: event.id })).data,
    secret,
  )
  assert.equal(
    (await call(previous, 'my_result', { event_id: event.id })).status,
    403,
  )
  pass(
    'Invitación reemitida recupera el mismo resultado publicado sin rehabilitar accesos anteriores',
  )
  await ok(org, 'revoke_invitation', {
    event_id: event.id,
    participant_id: ids[1],
  })
  const old = (await participant.auth.getSession()).data.session.access_token
  assert.ok(!(await participant.auth.signOut({ scope: 'local' })).error)
  const after = await fetch(`${local.API_URL}/functions/v1/access`, {
    method: 'POST',
    headers: {
      apikey: local.PUBLISHABLE_KEY,
      Authorization: `Bearer ${old}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'workspace', data: { event_id: event.id } }),
  })
  assert.ok(
    [401, 403].includes(after.status),
    'Cerrar sesión corta el acceso del JWT anterior',
  )
  pass('Revocación y cierre de sesión oficiales de Supabase Auth')
  const otherSession = (await other.auth.getSession()).data.session
  let malformedBlocked = false
  for (let n = 0; n < 61; n++) {
    const malformed = await fetch(`${local.API_URL}/functions/v1/access`, {
      method: 'POST',
      headers: {
        apikey: local.PUBLISHABLE_KEY,
        Authorization: `Bearer ${otherSession.access_token}`,
        'Content-Type': 'application/json',
      },
      body: '{',
    })
    if (malformed.status === 429) {
      assert.equal(malformed.headers.get('retry-after'), '60')
      malformedBlocked = true
      break
    }
    assert.equal(malformed.status, 400)
  }
  assert.ok(
    malformedBlocked,
    'El JSON inválido también debe consumir el límite general',
  )
  pass('Los cuerpos malformados no evaden el límite general de solicitudes')
  console.log(
    `Integración local: ${checks} recorridos aprobados. Sin recursos remotos.`,
  )
} finally {
  if (eventIds.length)
    sql(
      `delete from public.events where id in (${eventIds.map(uuid).join(',')})`,
    )
  for (const id of users) await admin.auth.admin.deleteUser(id)
}
