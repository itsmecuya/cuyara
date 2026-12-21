import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const plugin = await readFile(new URL('../plugins/download/ytmp3.js', import.meta.url), 'utf8')
const kernel = await readFile(new URL('../src/lib/system/media-scraper.js', import.meta.url), 'utf8')

test('YTMP3 validates YouTube input and bounds provider requests', () => {
  assert.match(plugin, /function validateYouTubeUrl/)
  assert.match(plugin, /host === 'youtu\.be' \|\| host === 'youtube\.com' \|\| host\.endsWith\('\.youtube\.com'\)/)
  assert.match(plugin, /timeout: 45000/)
  assert.match(plugin, /MAX_PROVIDER_BYTES = 2 \* 1024 \* 1024/)
  assert.match(plugin, /maxContentLength: MAX_PROVIDER_BYTES/)
})

test('YTMP3 direct media is DNS-pinned and streamed with a 50 MB cap', () => {
  assert.match(plugin, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(plugin, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(plugin, /redirect: 'manual'/)
  assert.match(plugin, /MAX_REDIRECTS = 3/)
  assert.match(plugin, /Readable\.fromWeb\(response\.body\)/)
  assert.match(plugin, /received > MAX_AUDIO_BYTES/)
  assert.match(plugin, /finally \{\s*if \(tempFile\) await fs\.promises\.unlink\(tempFile\)/)
})

test('shared MP3 fallback conversion streams input and bounds output', () => {
  assert.match(kernel, /async function fallbackToMp3Buffer\(rawUrl\)/)
  assert.match(kernel, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(kernel, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(kernel, /MAX_INPUT_BYTES = 100 \* 1024 \* 1024/)
  assert.match(kernel, /MAX_OUTPUT_BYTES = 50 \* 1024 \* 1024/)
  assert.match(kernel, /Readable\.fromWeb\(response\.body\)/)
  assert.match(kernel, /'-fs', String\(MAX_OUTPUT_BYTES\)/)
  assert.match(kernel, /outputStat\.size > MAX_OUTPUT_BYTES/)
  assert.match(kernel, /if \(fs\.existsSync\(inputPath\)\) fs\.unlinkSync\(inputPath\)/)
  assert.match(kernel, /if \(fs\.existsSync\(outputPath\)\) fs\.unlinkSync\(outputPath\)/)
})
