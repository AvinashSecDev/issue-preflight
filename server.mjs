// Local, single-user adapter.
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync } from 'node:fs'
import { handle } from './workspace.mjs'
const path = (file) => new URL(file, import.meta.url)
const host = '127.0.0.1',
  port = 4173,
  origin = 'http://' + host + ':' + port
mkdirSync(path('data/'), { recursive: true, mode: 0o700 })
const db = new DatabaseSync(path('data/preflight.sqlite'))
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='workspaces'").get()) {
  db.exec(readFileSync(path('schema.sql'), 'utf8'))
}
const adapter = {
  prepare(query) {
    const stmt = db.prepare(query)
    return {
      bind(...args) {
        return { first: () => stmt.get(...args), run: () => ({ meta: stmt.run(...args) }) }
      },
    }
  },
}
const paths = new Map([
  ['/', 'text/html; charset=utf-8'],
  ['/style.css', 'text/css; charset=utf-8'],
  ...['engine', 'app', 'icons', 'templates', 'sample', 'backup', 'validation'].map((name) => [
    '/' + name + '.js',
    'text/javascript; charset=utf-8',
  ]),
  ['/brand.svg', 'image/svg+xml'],
  ['/DMSans_400Regular.ttf', 'font/ttf'],
  ['/DMSans_700Bold.ttf', 'font/ttf'],
])
createServer(async (req, res) => {
  const stop = (status, message) => {
    res.writeHead(status)
    res.end(message)
  }
  try {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'",
    )
    if (
      req.headers.host !== host + ':' + port ||
      (req.headers.origin && req.headers.origin !== origin) ||
      req.headers['sec-fetch-site'] === 'cross-site'
    )
      return stop(403, 'Use ' + origin)
    const { pathname } = new URL(req.url, origin)
    if (pathname === '/api/workspace') {
      if (!['GET', 'PUT'].includes(req.method)) return stop(405, 'Method unavailable')
      const options = { method: req.method, headers: req.headers }
      if (req.method === 'PUT') Object.assign(options, { body: req, duplex: 'half' })
      const response = await handle(new Request(origin + pathname, options), 'local', adapter)
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(Buffer.from(await response.arrayBuffer()))
      return
    }
    if (req.method !== 'GET' || !paths.has(pathname)) return stop(404, 'Page unavailable')
    const body =
      pathname === '/'
        ? readFileSync(path('docs/index.html'), 'utf8').replace('data-local="no"', 'data-local="yes"')
        : readFileSync(path('docs' + pathname))
    res.writeHead(200, { 'Content-Type': paths.get(pathname) })
    res.end(body)
  } catch {
    if (!res.headersSent) stop(500, 'Local operation failed')
    else res.end()
  }
}).listen(port, host, () => console.log('Open ' + origin + ' in your browser. Press Ctrl+C to stop.'))
