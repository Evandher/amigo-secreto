import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, EventRow } from './database.types'

// Preparado, sin conexión a la UI. La identidad se obtiene de Auth en servidor.
// No acepta organizer_id del consumidor y RLS sigue siendo la autoridad final.
export async function listOrganizerEvents(
  client: SupabaseClient<Database>,
): Promise<EventRow[]> {
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser()
  if (authError || !user || user.is_anonymous || !user.email_confirmed_at) {
    throw new Error(
      'Inicia sesión con un correo verificado para consultar tus eventos.',
    )
  }
  const { data, error } = await client
    .from('events')
    .select('*')
    .eq('organizer_id', user.id)
    .order('created_at', { ascending: false })
  if (error)
    throw new Error('No se pudieron consultar tus eventos. Intenta de nuevo.')
  return data
}
