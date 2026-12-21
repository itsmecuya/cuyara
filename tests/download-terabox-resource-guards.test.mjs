import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/download/terabox.js', import.meta.url), 'utf8')

test('TeraBox direct downloads are streamed with a strict byte limit', () => {
  assert.match(source, /MAX_FILE_BYTES = 200 \* 1024 \* 1024/)
  assert.match(source, /responseType: 'stream'/)
  assert.match(source, /received > MAX_FILE_BYTES/)
  assert.match(source, /DOWNLOAD_TIMEOUT_MS = 120_000/)
  assert.match(source, /pipeline\(response\.data, limiter/)
})

test('TeraBox uses unique temporary files and cleans both conversion paths', () => {
  assert.match(source, /randomUUID\(\)/)
  assert.match(source, /document: \{ url: tmpFile \}/)
  assert.match(source, /fs\.promises\.stat\(outputFile\)/)
  assert.match(source, /outputStat\.size > MAX_FILE_BYTES/)
  assert.match(source, /finally \{[\s\S]*fs\.promises\.unlink\(tmpFile\)/)
  assert.match(source, /fs\.promises\.unlink\(\`\$\{tmpFile\}\.mp4\`\)/)
})
