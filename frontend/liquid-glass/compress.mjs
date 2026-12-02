import { readFile, readdir, writeFile } from 'node:fs/promises'
import { brotliCompressSync, constants } from 'node:zlib'

const folder = new URL('../../.italyguksi/liquid-ui/', import.meta.url)
for (const name of await readdir(folder, { recursive: true })) {
  if (!/\.(js|css)$/.test(name)) continue
  const file = new URL(name.replaceAll('\\', '/'), folder)
  const source = await readFile(file)
  const data = brotliCompressSync(source, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } })
  await writeFile(new URL(file.href + '.br'), data)
}
