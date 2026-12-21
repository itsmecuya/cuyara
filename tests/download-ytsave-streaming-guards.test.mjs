import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/download/ytsave.js', import.meta.url), 'utf8')

test('SaveTube validates YouTube input using strict HTTPS hosts', () => {
  assert.match(source, /function validateYouTubeUrl/)
  assert.match(source, /host === 'youtu\.be'/)
  assert.match(source, /host === 'youtube\.com'/)
  assert.match(source, /host === 'music\.youtube\.com'/)
  assert.match(source, /url\.protocol !== 'https:'/)
})

test('SaveTube media downloads pin DNS, constrain redirects and stream to temp files', () => {
  assert.match(source, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(source, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(source, /redirect: 'manual'/)
  assert.match(source, /MAX_REDIRECTS = 3/)
  assert.match(source, /MAX_VIDEO_BYTES = 200 \* 1024 \* 1024/)
  assert.match(source, /MAX_AUDIO_BYTES = 50 \* 1024 \* 1024/)
  assert.match(source, /Readable\.fromWeb\(response\.body\)/)
  assert.match(source, /received > maxBytes/)
  assert.match(source, /text\/html/)
  assert.match(source, /finally \{\s*if \(tempFile\) await fs\.promises\.unlink\(tempFile\)/)
  assert.doesNotMatch(source, /sock\.sendMessage\(m\.chat, \{ (audio|video): \{ url: r\.url \}/)
})
