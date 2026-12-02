import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'

const license = await readFile(new URL('./vendor/LICENSE', import.meta.url), 'utf8')
await build({
  entryPoints: ['src/index.tsx'],
  outdir: '../../.italyguksi/liquid-ui',
  entryNames: 'index',
  chunkNames: 'chunks/[name]-[hash]',
  bundle: true,
  splitting: true,
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  minify: true,
  legalComments: 'linked',
  banner: { js: `/*! Liquid Glass UI\n${license.trim()}\n*/` },
  logLevel: 'info',
})
