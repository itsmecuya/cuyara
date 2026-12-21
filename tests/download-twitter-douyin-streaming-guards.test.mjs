import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const twitter = await readFile(new URL('../plugins/download/twitter.js', import.meta.url), 'utf8')
const douyin = await readFile(new URL('../plugins/download/douyin.js', import.meta.url), 'utf8')

test('Twitter/X downloader validates input and bounds provider response', () => {
  assert.match(twitter, /host === 'x\.com'/)
  assert.match(twitter, /host === 'twitter\.com'/)
  assert.match(twitter, /MAX_PROVIDER_BYTES = 2 \* 1024 \* 1024/)
  assert.match(twitter, /AbortSignal\.timeout\(20_000\)/)
  assert.match(twitter, /JSON\.parse\(await readBoundedText\(response\)\)/)
  assert.match(twitter, /replace\(\/[<>]\/g, ''\)/)
  assert.doesNotMatch(twitter, /replace\(\/<\[\^>\]\*>\/g/)
})

test('Twitter/X media is DNS-pinned, streamed, capped and cleaned', () => {
  assert.match(twitter, /MAX_VIDEO_BYTES = 100 \* 1024 \* 1024/)
  assert.match(twitter, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(twitter, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(twitter, /redirect: 'manual'/)
  assert.match(twitter, /Readable\.fromWeb\(response\.body\)/)
  assert.match(twitter, /received > MAX_VIDEO_BYTES/)
  assert.match(twitter, /video: \{ url: tempFile \}/)
  assert.match(twitter, /fs\.promises\.unlink\(tempFile\)/)
  assert.doesNotMatch(twitter, /arrayBuffer\(\)/)
})

test('Douyin input and provider responses are bounded', () => {
  assert.match(douyin, /host === 'douyin\.com'/)
  assert.match(douyin, /MAX_PROVIDER_BYTES = 2 \* 1024 \* 1024/)
  assert.match(douyin, /AbortSignal\.timeout\(20_000\)/)
  assert.match(douyin, /AbortSignal\.timeout\(30_000\)/)
  assert.match(douyin, /for await \(const chunk of response\.body\)/)
})

test('Douyin media is DNS-pinned, streamed, capped and cleaned', () => {
  assert.match(douyin, /MAX_MEDIA_BYTES = 200 \* 1024 \* 1024/)
  assert.match(douyin, /resolvePublicHttpsTarget\(current\.toString\(\)\)/)
  assert.match(douyin, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(douyin, /redirect: 'manual'/)
  assert.match(douyin, /Readable\.fromWeb\(response\.body\)/)
  assert.match(douyin, /received > MAX_MEDIA_BYTES/)
  assert.match(douyin, /video: \{ url: tempFile \}/)
  assert.match(douyin, /fs\.promises\.unlink\(tempFile\)/)
  assert.doesNotMatch(douyin, /arrayBuffer\(\)/)
})
