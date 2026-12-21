import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/download/ytmp4.js', import.meta.url), 'utf8')

test('YTMP4 validates exact YouTube hosts and bounds provider responses', () => {
  assert.match(source, /function validateYouTubeUrl/)
  assert.match(source, /host === 'youtu\.be' \|\| host === 'youtube\.com' \|\| host\.endsWith\('\.youtube\.com'\)/)
  assert.match(source, /timeout: 45000/)
  assert.match(source, /MAX_PROVIDER_BYTES = 2 \* 1024 \* 1024/)
  assert.match(source, /maxContentLength: MAX_PROVIDER_BYTES/)
})

test('YTMP4 streams media through pinned DNS and bounded redirects', () => {
  assert.match(source, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(source, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(source, /redirect: 'manual'/)
  assert.match(source, /MAX_REDIRECTS = 3/)
  assert.match(source, /MAX_VIDEO_BYTES = 200 \* 1024 \* 1024/)
  assert.match(source, /Readable\.fromWeb\(response\.body\)/)
  assert.match(source, /received > MAX_VIDEO_BYTES/)
  assert.match(source, /finally \{\s*if \(!saved\) await fs\.promises\.unlink\(filePath\)/)
  assert.match(source, /finally \{\s*if \(tempFile\) await fs\.promises\.unlink\(tempFile\)/)
  assert.doesNotMatch(source, /sock\.sendMedia\(m\.chat, downloadUrl/)
})
