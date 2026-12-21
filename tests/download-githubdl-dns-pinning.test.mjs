import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/download/githubdl.js', import.meta.url), 'utf8')

test('GitHub downloader pins DNS for metadata and archive requests', () => {
  assert.match(source, /resolvePublicHttpsTarget\(rawUrl\)/)
  assert.match(source, /createPinnedLookup\(hostname, addresses\)/)
  assert.match(source, /new Agent\(\{ connect: \{ lookup:/)
  assert.match(source, /fetchPinned\(apiTarget/)
  assert.match(source, /fetchPinned\(current\.toString\(\)/)
  assert.doesNotMatch(source, /await fetch\(current/)
  assert.doesNotMatch(source, /await fetch\(`https:\/\/api\.github\.com/)
})

test('GitHub archive redirects remain restricted and streamed with a byte cap', () => {
  assert.match(source, /ALLOWED_ARCHIVE_HOSTS = new Set\(\['github\.com', 'codeload\.github\.com'\]\)/)
  assert.match(source, /redirect: 'manual'/)
  assert.match(source, /MAX_REDIRECTS = 3/)
  assert.match(source, /MAX_ARCHIVE_BYTES = 100 \* 1024 \* 1024/)
  assert.match(source, /received > MAX_ARCHIVE_BYTES/)
  assert.match(source, /Readable\.fromWeb\(response\.body\)/)
  assert.match(source, /dispatcher\.close\(\)/)
})
