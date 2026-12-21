import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/sticker/sticker.js', import.meta.url), 'utf8')

test('sticker accepts quoted images and videos using wrapper flags, message type, or MIME type', () => {
  assert.match(source, /m\.quoted\?\.isImage/)
  assert.match(source, /m\.quoted\?\.isVideo/)
  assert.match(source, /quotedType === 'imageMessage'/)
  assert.match(source, /quotedType === 'videoMessage'/)
  assert.match(source, /quotedMime\.startsWith\('image\/'\)/)
  assert.match(source, /quotedMime\.startsWith\('video\/'\)/)
})

test('sticker downloads quoted media even when wrapper isMedia flag is absent', () => {
  assert.match(source, /m\.quoted\.isMedia \|\| quotedImage \|\| quotedVideo/)
  assert.match(source, /typeof m\.quoted\.download !== 'function'/)
  assert.match(source, /typeof m\.download !== 'function'/)
})


test('animated audio sticker uses FFmpeg 9-compatible frame synchronization', async () => {
  const source = await readFile(new URL('../plugins/sticker/sticker2.js', import.meta.url), 'utf8')
  assert.match(source, /"-fps_mode", "cfr"/)
  assert.doesNotMatch(source, /"-vsync",\s*"1"/)
})

test('static sticker WebP conversion explicitly retains the alpha pixel format', async () => {
  const engine = await readFile(new URL('../src/lib/system/elysia-engine.js', import.meta.url), 'utf8')
  assert.match(engine, /'-pix_fmt', 'yuva420p'/)
  assert.match(engine, /'-lossless', '1'/)
})
