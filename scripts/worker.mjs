import { build } from 'esbuild'
await build({
  entryPoints: ['src/ar/tracker.worker.ts'],
  outfile: 'public/tracker.js',
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  legalComments: 'inline',
})
