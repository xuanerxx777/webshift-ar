// Bundle the production entry (including its lazy detector) for file:// use.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { build } from 'esbuild'

const read = (path) => readFileSync(join('dist', path))
const types = {
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.task': 'application/octet-stream',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
}
const dataURL = (path) => 'data:' + types[extname(path)] + ';base64,' + read(path).toString('base64')
let html = read('index.html').toString()
const entry = html.match(/<script type="module"[^>]*src="([^"]+)"><\/script>/)
const style = html.match(/<link rel="stylesheet"[^>]*href="([^"]+)">/)
const js = await build({
  entryPoints: [join('dist', entry[1])],
  format: 'esm',
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
})
const css = read(style[1])
  .toString()
  .replace(/url\((\.[^)]+)\)/g, (_, path) => 'url(' + dataURL(join('assets', path)) + ')')
html = html
  .replace(entry[0], '')
  .replace(style[0], () => '<style>' + css + '</style>')
  .replace('./mark.svg', dataURL('mark.svg'))
  .replace(/<link rel="preload"[^>]+>/, '')

const paths = [
  'tracker.js', 'mark.svg',
  ...['art', 'wasm', 'models'].flatMap((dir) =>
    readdirSync('dist/' + dir)
      .filter((f) => types[extname(f)])
      .map((f) => dir + '/' + f),
  ),
]
const assets = paths.map((path) => [path, types[extname(path)], read(path).toString('base64')])
const loader =
  '<script type="application/json" id="resources">' +
  JSON.stringify(assets) +
  '</script>' +
  '<script>' +
  '(' +
  function () {
    const el = document.getElementById('resources')
    window.webshiftAssets = {}
    for (const [path, type, encoded] of JSON.parse(el.textContent)) {
      const bytes = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(encoded)
        : Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
      window.webshiftAssets[path] = new Blob([bytes], { type })
    }
    el.remove()
  }.toString() +
  ')()</script>'
const app =
  '<script type="module">' + js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '</script>'
writeFileSync(
  '../蛛网觉醒-双击打开.html',
  html.replace('</body>', () => loader + app + '</body>'),
)
