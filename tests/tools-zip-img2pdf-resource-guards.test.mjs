import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const zip = await readFile(new URL('../plugins/tools/zipfile.js', import.meta.url), 'utf8');
const img2pdf = await readFile(new URL('../plugins/tools/img2pdf.js', import.meta.url), 'utf8');

test('ZIP creation and extraction enforce input, entry, expansion and output limits', () => {
  assert.match(zip, /MAX_INPUT_BYTES = 20 \* 1024 \* 1024/);
  assert.match(zip, /MAX_ENTRY_BYTES = 20 \* 1024 \* 1024/);
  assert.match(zip, /MAX_TOTAL_UNCOMPRESSED_BYTES = 100 \* 1024 \* 1024/);
  assert.match(zip, /MAX_ENTRIES = 500/);
  assert.match(zip, /declaredTotal > MAX_TOTAL_UNCOMPRESSED_BYTES/);
  assert.match(zip, /outBuf\.length > MAX_OUTPUT_BYTES/);
  assert.match(zip, /split\("\/"\)\.pop\(\)/);
});

test('Image to PDF bounds image count, bytes, decoded pixels and PDF output', () => {
  assert.match(img2pdf, /MAX_IMAGES = 10/);
  assert.match(img2pdf, /MAX_IMAGE_BYTES = 12 \* 1024 \* 1024/);
  assert.match(img2pdf, /MAX_TOTAL_IMAGE_BYTES = 30 \* 1024 \* 1024/);
  assert.match(img2pdf, /MAX_IMAGE_PIXELS = 40_000_000/);
  assert.match(img2pdf, /limitInputPixels: MAX_IMAGE_PIXELS/);
  assert.match(img2pdf, /MAX_PDF_BYTES = 40 \* 1024 \* 1024/);
  assert.match(img2pdf, /totalBytes > MAX_PDF_BYTES/);
});
