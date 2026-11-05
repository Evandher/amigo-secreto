import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { loadEnv } from 'vite'
import { readSupabaseConfig } from './src/services/supabase/config'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // Fallar ANTES de empaquetar si se intenta inyectar una clave privilegiada.
  readSupabaseConfig(env)
  if (env.VITE_APP_MODE && !['demo', 'live'].includes(env.VITE_APP_MODE))
    throw new Error('VITE_APP_MODE debe ser demo o live.')
  return {
    plugins: [react(), tailwindcss()],
    test: { environment: 'node' },
  }
})
