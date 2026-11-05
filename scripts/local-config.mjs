import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
const status = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
if (existsSync('.env.local')) {
  console.log('Se conserva .env.local existente.')
  process.exit(0)
}
writeFileSync(
  '.env.local',
  `# Configuración pública de Supabase LOCAL. No contiene secretos de servidor.\nVITE_SUPABASE_URL=${status.API_URL}\nVITE_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}\nVITE_APP_MODE=demo\n`,
)
console.log(
  'Configuración pública local preparada. Acceso real: /?modo=real. Demo: /?modo=demo.',
)
