// Vista previa LOCAL de dist con rutas/cabeceras de vercel.json. No despliega.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, sep, extname } from 'node:path'
const root = resolve('dist')
const config = JSON.parse(await readFile('vercel.json', 'utf8'))
const headers = Object.fromEntries(
  config.headers
    .find((h) => h.source === '/(.*)')
    .headers.map((h) => [h.key, h.value]),
)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}
createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, headers).end()
      return
    }
    let path = new URL(req.url, 'http://localhost').pathname
    const rewrite = config.rewrites.find((r) => r.source === path)
    if (rewrite) path = rewrite.destination
    if (path === '/') path = '/index.html'
    const target = resolve(root, '.' + decodeURIComponent(path))
    if (!target.startsWith(root + sep)) {
      res.writeHead(404, headers).end()
      return
    }
    const bytes = await readFile(target)
    res.writeHead(200, {
      ...headers,
      'Content-Type': types[extname(target)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    })
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch {
    res.writeHead(404, headers).end()
  }
}).listen(4174, '127.0.0.1', () =>
  console.log(
    'Vista previa local con cabeceras: http://localhost:4174 (no sustituye verificar Vercel real).',
  ),
)
