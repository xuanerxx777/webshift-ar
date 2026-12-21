// A small loopback-only server for the prebuilt package. No npm install required.
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { extname, join, sep } from 'node:path'
import { execFile } from 'node:child_process'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
if (!existsSync(join(root, 'index.html'))) {
  console.error('找不到生产包，请先运行 npm run build。')
  process.exit(1)
}
const base = realpathSync(root) + sep
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
const server = createServer((req, res) => {
  try {
    if (
      !['127.0.0.1', 'localhost'].some(host => req.headers.host === host + ':' + server.address().port) ||
      !['GET', 'HEAD'].includes(req.method)
    ) {
      res.writeHead(403).end()
      return
    }
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname
    const path = realpathSync(join(base, pathname === '/' ? 'index.html' : decodeURIComponent(pathname)))
    if (!path.startsWith(base) || !statSync(path).isFile()) throw Error('missing')
    res.writeHead(200, {
      'Content-Type': mime[extname(path)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    if (req.method === 'HEAD') res.end()
    else
      createReadStream(path)
        .on('error', () => res.destroy())
        .pipe(res)
  } catch {
    res.writeHead(404).end()
  }
})
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') server.listen(0, '127.0.0.1')
  else throw err
})
server.on('listening', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/'
  console.log('WEB SHIFT 已启动  ' + url + '\n按 Control + C 停止运行。')
  if (process.platform === 'darwin' && process.argv.includes('--open')) execFile('/usr/bin/open', [url])
})
server.listen(4173, '127.0.0.1')
