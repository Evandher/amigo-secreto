import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, EventRow } from './database.types'
export type BrowserClient = SupabaseClient<Database>
export type DrawPreview = {
  published: boolean
  possible?: boolean
  confirmed?: number
  active_restrictions?: number
  revision?: string
}
export type Recipient = {
  name: string
  wishes: { description: string; url: string | null }[]
}
export class AccessError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message)
    this.name = 'AccessError'
  }
}
export type RealParticipant = {
  id: string
  name: string
  status: 'invited' | 'confirmed' | 'declined'
}
export type RealRestriction = {
  id: string
  participant_low: string
  participant_high: string
}
export type WorkspaceSnapshot = {
  event: EventRow
  role: 'organizer' | 'participant'
  participant_id: string | null
  total: number
  confirmed: number
  people: RealParticipant[]
  restrictions: RealRestriction[]
  wishes: { description: string; url: string | null }[]
}
export async function accessRequest<T>(
  client: BrowserClient,
  action: string,
  data: Record<string, unknown> = {},
): Promise<{ data: T; token?: string; email?: { accepted: boolean } }> {
  const result = await client.functions.invoke<{
    data: T
    token?: string
    email?: { accepted: boolean }
    error?: string
  }>('access', { body: { action, data } })
  if (result.error) {
    let code: string | undefined
    let message =
      'No pudimos completar la solicitud. Comprueba tu conexión e intenta de nuevo.'
    if (result.error.context instanceof Response) {
      try {
        const body = await result.error.context.json()
        if (typeof body.error === 'string') message = body.error
        if (body.code === 'session_renewal_required') code = body.code
      } catch {
        /* Sin detalles sensibles. */
      }
    }
    throw new AccessError(message, code)
  }
  if (!result.data || result.data.error)
    throw new Error(result.data?.error ?? 'Respuesta no disponible.')
  return result.data
}
