import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { loadEnv } from 'vite'
import { readSupabaseConfig } from './src/services/supabase/config'
import {
  readTurnstileSiteKey,
  validateProductionConfig,
} from './src/services/supabase/production'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // Fallar ANTES de empaquetar si se intenta inyectar una clave privilegiada.
  readSupabaseConfig(env)
  readTurnstileSiteKey(env)
  if (
    process.env.VERCEL_ENV === 'production' ||
    process.env.AMIGO_PRODUCTION_CHECK === '1'
  )
    validateProductionConfig(env)
  if (env.VITE_APP_MODE && !['demo', 'live'].includes(env.VITE_APP_MODE))
    throw new Error('VITE_APP_MODE debe ser demo o live.')
  return {
    plugins: [react(), tailwindcss()],
    test: { environment: 'node' },
  }
})
