import { resolveConfig } from 'vite'
import { verifyRelease } from './verify-release.mjs'

try {
  process.env.AMIGO_PRODUCTION_CHECK = '1'
  await resolveConfig({ mode: 'production' }, 'build')
  verifyRelease()
  console.log(
    'Configuración pública y archivos de publicación correctos. No se contactó Supabase ni Vercel; SMTP, Auth y CAPTCHA remotos requieren comprobación manual.',
  )
} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : 'La preparación de producción está incompleta.',
  )
  process.exitCode = 1
}
