import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../plugins/tools/qrcode.js', import.meta.url), 'utf8')

test('QR tool generates PNG locally without depending on a remote QR service', () => {
  assert.match(source, /import QRCode from ['"]qrcode['"]/)
  assert.match(source, /QRCode\.toBuffer\(/)
  assert.match(source, /type:\s*['"]png['"]/)
  assert.match(source, /image:\s*qrBuffer/)
  assert.doesNotMatch(source, /quickchart\.io|api\.qrserver\.com/)
})
