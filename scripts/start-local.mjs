import { spawn } from 'node:child_process'

// La CLI devuelve claves locales en stdout: mostrar únicamente URLs públicas.
const child = spawn(
  process.execPath,
  ['node_modules/supabase/dist/supabase.js', 'start'],
  { stdio: ['inherit', 'pipe', 'inherit'] },
)
let output = ''
child.stdout.on('data', (chunk) => {
  output += chunk.toString()
})
child.on('error', () => {
  console.error(
    'No se pudo iniciar Supabase CLI. Ejecuta npm ci y comprueba Docker.',
  )
  process.exitCode = 1
})
child.on('close', (code) => {
  if (code !== 0) {
    console.error(
      'Supabase local no pudo iniciar. Revisa el diagnóstico de Docker indicado arriba.',
    )
    process.exitCode = code ?? 1
    return
  }
  const status = output
    .split(/\r?\n/)
    .reverse()
    .map((line) => {
      try {
        return JSON.parse(line)
      } catch {
        return null
      }
    })
    .find((value) => value?.API_URL)
  console.log('Supabase local está disponible.')
  if (status)
    for (const key of ['API_URL', 'STUDIO_URL', 'MAILPIT_URL'])
      if (status[key]) console.log(`${key}: ${status[key]}`)
  console.log(
    'Usa npm run local:config para preparar la configuración pública del frontend.',
  )
})
