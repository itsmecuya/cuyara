import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const drive = await readFile(new URL('../plugins/download/drivedl.js', import.meta.url), 'utf8')
const gitclone = await readFile(new URL('../plugins/download/gitclone.js', import.meta.url), 'utf8')
const mediafire = await readFile(new URL('../plugins/download/mediafire.js', import.meta.url), 'utf8')

test('Google Drive downloader caps metadata and streamed bytes and isolates temp files', () => {
  assert.match(drive, /MAX_FILE_BYTES = 100 \* 1024 \* 1024/)
  assert.match(drive, /timeout: DOWNLOAD_TIMEOUT_MS/)
  assert.match(drive, /responseType: 'stream'/)
  assert.match(drive, /received > MAX_FILE_BYTES/)
  assert.match(drive, /randomUUID\(\)/)
  assert.match(drive, /finally \{[\s\S]*unlink\(tmpPath\)/)
  assert.match(drive, /path\.basename\(String\(name/)
  assert.match(drive, /function extractGDrive\(/)
  assert.match(drive, /function formatSize\(/)
  assert.match(drive, /drive\.google\.com/)
})

test('GitHub clone restricts redirect hosts and bounds streamed archive bytes', () => {
  assert.match(gitclone, /ALLOWED_HOSTS = new Set/)
  assert.match(gitclone, /redirect: 'manual'/)
  assert.match(gitclone, /redirects <= 3/)
  assert.match(gitclone, /MAX_ARCHIVE_BYTES = 100 \* 1024 \* 1024/)
  assert.match(gitclone, /received > MAX_ARCHIVE_BYTES/)
  assert.match(gitclone, /Readable\.fromWeb\(response\.body\)/)
})

test('MediaFire downloader restricts hosts, redirects, time and transfer sizes', () => {
  assert.match(mediafire, /hostname\.endsWith\('\.mediafire\.com'\)/)
  assert.match(mediafire, /maxRedirects: 0/)
  assert.match(mediafire, /redirects <= 5/)
  assert.match(mediafire, /MAX_PAGE_BYTES = 2 \* 1024 \* 1024/)
  assert.match(mediafire, /MAX_FILE_BYTES = 100 \* 1024 \* 1024/)
  assert.match(mediafire, /received > MAX_FILE_BYTES/)
  assert.match(mediafire, /timeout: TIMEOUT_MS/)
})
