import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

export function verifyRelease() {
  const manifest = JSON.parse(
    readFileSync('deploy/migrations.sha256.json', 'utf8'),
  )
  const names = readdirSync('supabase/migrations')
    .filter((n) => n.endsWith('.sql'))
    .sort()
  assert.deepEqual(
    names,
    Object.keys(manifest).sort(),
    'Migraciones sin revisar: actualiza el manifiesto tras verificar localmente.',
  )
  for (const name of names) {
    // Normalizar CRLF para que el manifiesto sea portable entre Windows/Linux.
    const sql = readFileSync(`supabase/migrations/${name}`, 'utf8').replaceAll(
      '\r\n',
      '\n',
    )
    assert.equal(
      createHash('sha256').update(sql).digest('hex'),
      manifest[name],
      `Migración modificada: ${name}`,
    )
  }
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
  assert.equal(config.outputDirectory, 'dist')
  assert.equal(config.buildCommand, 'npm run build')
  assert.equal(
    config.git.deploymentEnabled,
    false,
    'Publicaciones automáticas deben permanecer desactivadas hasta aprobación.',
  )
  for (const route of ['/auth/callback', '/invitacion'])
    assert.ok(
      config.rewrites.some(
        (r) => r.source === route && r.destination === '/index.html',
      ),
      'Falta una ruta SPA privada.',
    )
  const headers = config.headers.find((h) => h.source === '/(.*)').headers
  assert.equal(
    headers.find((h) => h.key === 'Referrer-Policy')?.value,
    'no-referrer',
  )
  const csp =
    headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? ''
  assert.ok(
    csp.includes("frame-ancestors 'none'") &&
      csp.includes('https://challenges.cloudflare.com') &&
      !csp.includes("'unsafe-eval'"),
    'CSP incompleta o insegura.',
  )
  console.log(
    `${names.length} migraciones verificadas por SHA-256; SPA y cabeceras preparadas. Sin acciones remotas.`,
  )
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  verifyRelease()
