import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/download/tiktok2.js', import.meta.url), 'utf8')

test('TikTok2 validates input and bounds provider responses', () => {
  assert.match(source, /function validateTikTokUrl/)
  assert.match(source, /host === 'tiktok.com' \|\| host\.endsWith\('\.tiktok\.com'\)/)
  assert.match(source, /timeout: PROVIDER_TIMEOUT_MS/)
  assert.match(source, /MAX_PROVIDER_BYTES = 2 \* 1024 \* 1024/)
  assert.match(source, /maxContentLength: MAX_PROVIDER_BYTES/)
})

test('TikTok2 media fetch pins DNS, bounds redirects and streams to disk', () => {
  assert.match(source, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(source, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(source, /redirect: 'manual'/)
  assert.match(source, /MAX_REDIRECTS = 3/)
  assert.match(source, /Readable\.fromWeb\(response\.body\)/)
  assert.match(source, /received > maxBytes/)
  assert.match(source, /MAX_VIDEO_BYTES = 100 \* 1024 \* 1024/)
  assert.match(source, /MAX_IMAGE_BYTES = 15 \* 1024 \* 1024/)
  assert.match(source, /MAX_TOTAL_SLIDE_BYTES = 60 \* 1024 \* 1024/)
  assert.match(source, /finally \{\s*if \(!saved\) await fs\.promises\.unlink\(filePath\)/)
  assert.match(source, /Promise\.all\(tempFiles\.map\(file => fs\.promises\.unlink\(file\)/)
  assert.doesNotMatch(source, /responseType:\s*'arraybuffer'/)
})
