import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/download/soundcloud-dl.js', import.meta.url), 'utf8')

test('SoundCloud external requests use public HTTPS validation and pinned DNS', () => {
  assert.match(source, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(source, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(source, /new Agent\(\{ connect: \{ lookup:/)
  assert.match(source, /redirect: 'manual'/)
  assert.match(source, /AbortSignal\.timeout\(timeoutMs\)/)
  assert.match(source, /maxRedirects = 3/)
})

test('SoundCloud page, scripts and API responses have explicit response caps', () => {
  assert.match(source, /maxBytes: 5 \* 1024 \* 1024/)
  assert.match(source, /maxBytes: 10 \* 1024 \* 1024/)
  assert.match(source, /u\.hostname\.toLowerCase\(\) !== 'api-v2\.soundcloud\.com'/)
  assert.match(source, /Respons JSON SoundCloud tidak valid/)
})

test('SoundCloud audio stream is bounded and not buffered by Axios', () => {
  assert.match(source, /maxBytes: MAX_BYTES/)
  assert.match(source, /contentType\.includes\('text\/html'\) \|\| contentType\.includes\('application\/json'\)/)
  assert.match(source, /audio: downloaded\.body/)
  assert.doesNotMatch(source, /responseType: 'arraybuffer'/)
})
