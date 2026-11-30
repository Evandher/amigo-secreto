export class InputError extends Error {}
export type Command = { action: string; data: Record<string, unknown> }
const fields: Record<string, string[]> = {
  list_events: [],
  send_account_setup: ['event_id', 'participant_id', 'email', 'confirmed'],
  create_event: ['name', 'date', 'budget'],
  edit_event: ['event_id', 'name', 'date', 'budget'],
  workspace: ['event_id'],
  add_participant: ['event_id', 'name'],
  issue_invitation: ['event_id', 'participant_id'],
  revoke_invitation: ['event_id', 'participant_id'],
  rename_participant: ['event_id', 'participant_id', 'name'],
  remove_participant: ['event_id', 'participant_id'],
  redeem_invitation: ['token'],
  confirm_participation: ['event_id'],
  save_wishes: ['event_id', 'wishes'],
  add_restriction: ['event_id', 'first', 'second'],
  remove_restriction: ['event_id', 'restriction_id'],
  draw_preview: ['event_id'],
  draw_execute: ['event_id', 'revision', 'request_id', 'confirmed'],
  my_result: ['event_id'],
}
export function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
}
function text(value: unknown, min: number, max: number, multiline = false) {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.trim().length > max ||
    Array.from(value).some(
      (char) =>
        char.charCodeAt(0) < 32 &&
        !(multiline && ['\n', '\r', '\t'].includes(char)),
    )
  )
    throw new InputError('Revisa los campos del formulario.')
  return value.trim()
}
export function validateCommand(input: unknown): Command {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new InputError('Solicitud inválida.')
  const body = input as Record<string, unknown>
  if (
    Object.keys(body).some((k) => !['action', 'data'].includes(k)) ||
    typeof body.action !== 'string' ||
    !Object.hasOwn(fields, body.action)
  )
    throw new InputError('Operación no admitida.')
  const data = body.data ?? {}
  if (typeof data !== 'object' || !data || Array.isArray(data))
    throw new InputError('Solicitud inválida.')
  const values = { ...data } as Record<string, unknown>
  if (
    Object.keys(values).some(
      (k) =>
        !fields[body.action as string].includes(k) &&
        !(
          k === 'email' &&
          ['add_participant', 'issue_invitation'].includes(
            body.action as string,
          )
        ),
    ) ||
    fields[body.action].some((k) => !Object.hasOwn(values, k))
  )
    throw new InputError('Solicitud inválida.')
  if (body.action === 'send_account_setup' && values.confirmed !== true)
    throw new InputError(
      'Confirma el correo de esta persona antes de continuar.',
    )
  if ('email' in values) values.email = validateEmail(values.email)
  for (const key of [
    'event_id',
    'participant_id',
    'restriction_id',
    'first',
    'second',
    'request_id',
  ])
    if (key in values && !isUuid(values[key]))
      throw new InputError('Referencia inválida.')
  if (
    body.action === 'draw_execute' &&
    (values.confirmed !== true ||
      typeof values.revision !== 'string' ||
      !/^[0-9a-f]{32}$/.test(values.revision))
  )
    throw new InputError('Revisa el sorteo y confirma su publicación.')
  if ('name' in values)
    values.name = text(
      values.name,
      body.action.includes('event') ? 3 : 2,
      body.action.includes('event') ? 70 : 80,
    )
  if (
    'date' in values &&
    (typeof values.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(values.date) ||
      Number.isNaN(Date.parse(values.date)) ||
      new Date(values.date).toISOString().slice(0, 10) !== values.date)
  )
    throw new InputError('Fecha inválida.')
  if (
    'budget' in values &&
    (typeof values.budget !== 'number' ||
      !Number.isFinite(values.budget) ||
      values.budget < 1 ||
      values.budget > 10000 ||
      Math.abs(values.budget * 100 - Math.round(values.budget * 100)) >
        0.000001)
  )
    throw new InputError('Presupuesto inválido.')
  if (
    'token' in values &&
    (typeof values.token !== 'string' || !/^[0-9a-f]{64}$/.test(values.token))
  )
    throw new InputError(
      'La invitación no está disponible. Solicita un enlace nuevo.',
    )
  if ('wishes' in values) {
    if (!Array.isArray(values.wishes) || values.wishes.length > 3)
      throw new InputError('Puedes guardar hasta tres deseos.')
    values.wishes = values.wishes.map((entry: unknown) => {
      if (
        !entry ||
        typeof entry !== 'object' ||
        Array.isArray(entry) ||
        Object.keys(entry).some((k) => !['description', 'url'].includes(k))
      )
        throw new InputError('Deseo inválido.')
      const wish = entry as Record<string, unknown>,
        description = text(wish.description, 1, 300, true)
      const url =
        wish.url === '' || wish.url === undefined ? '' : text(wish.url, 1, 2048)
      if (url) {
        let parsed: URL
        try {
          parsed = new URL(url)
        } catch {
          throw new InputError('Enlace inválido.')
        }
        if (
          !['http:', 'https:'].includes(parsed.protocol) ||
          parsed.username ||
          parsed.password ||
          /\s/.test(url)
        )
          throw new InputError('Usa un enlace http o https sin credenciales.')
      }
      return { description, url }
    })
  }
  if ('first' in values && values.first === values.second)
    throw new InputError('Selecciona dos personas diferentes.')
  return { action: body.action, data: values }
}
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  )
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
export function createInvitationToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}

export function validateEmail(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length > 254 ||
    !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(
      value,
    ) ||
    value.split('@')[0].length > 64 ||
    value.startsWith('.') ||
    value.includes('..') ||
    value.includes('.@')
  )
    throw new InputError('Escribe un correo electrónico válido.')
  return value
}
