import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/tools/kompres.js', import.meta.url), 'utf8')

test('compression rejects oversized media before and after download', () => {
  assert.match(source, /MAX_IMAGE_INPUT_BYTES = 20 \* 1024 \* 1024/)
  assert.match(source, /MAX_VIDEO_INPUT_BYTES = 50 \* 1024 \* 1024/)
  assert.match(source, /declaredMediaSize\(sourceMessage\)/)
  assert.match(source, /declaredSize > maxInputBytes/)
  assert.match(source, /rawBuf\.length > maxInputBytes/)
})

test('compression caps FFmpeg output and validates generated video file', () => {
  assert.match(source, /MAX_OUTPUT_BYTES = 50 \* 1024 \* 1024/)
  assert.match(source, /"-fs", String\(MAX_OUTPUT_BYTES\)/)
  assert.match(source, /outputStat\.size > MAX_OUTPUT_BYTES/)
  assert.match(source, /timeoutMs: 120000/)
  assert.match(source, /finally \{[\s\S]*fs\.unlinkSync\(inFile\)/)
  assert.match(source, /fs\.unlinkSync\(outFile\)/)
})
