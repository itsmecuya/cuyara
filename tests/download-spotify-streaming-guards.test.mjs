import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/download/spotifymp3.js', import.meta.url), 'utf8')

test('Spotify media downloads validate public HTTPS DNS and pin the connector', () => {
  assert.match(source, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(source, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(source, /new Agent\(\{ connect: \{ lookup:/)
  assert.match(source, /redirect: 'manual'/)
  assert.match(source, /maxRedirects = 3/)
  assert.match(source, /AbortSignal\.timeout\(120000\)/)
})

test('Spotify audio and cover buffers have independent hard caps and MIME checks', () => {
  assert.match(source, /kind === 'audio' \? CACHE_MAX_ITEM : 10 \* 1024 \* 1024/)
  assert.match(source, /received > maxBytes/)
  assert.match(source, /declared > maxBytes/)
  assert.match(source, /type\.includes\('text\/html'\) \|\| type\.includes\('application\/json'\)/)
  assert.match(source, /kind === 'image' && !type\.startsWith\('image\/'\)/)
  assert.match(source, /Buffer\.concat\(chunks, received\)/)
  assert.doesNotMatch(source, /responseType: 'arraybuffer'/)
})
