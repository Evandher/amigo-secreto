import { createClient } from '@supabase/supabase-js'
import { readSupabaseConfig } from './config'
import type { Database } from './database.types'

// Factoría sin efectos al importar. El modo demo nunca la invoca.
let browserClient: ReturnType<typeof createClient<Database>> | null = null
export function createSupabaseBrowserClient(
  env: Record<string, unknown> = {
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env
      .VITE_SUPABASE_PUBLISHABLE_KEY,
  },
) {
  const config = readSupabaseConfig(env)
  if (!config) return null
  if (browserClient) return browserClient
  browserClient = createClient<Database>(config.url, config.publishableKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  })
  return browserClient
}
