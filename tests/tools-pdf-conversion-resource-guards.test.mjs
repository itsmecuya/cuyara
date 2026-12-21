import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const merge = await readFile(new URL('../plugins/tools/mergepdf.js', import.meta.url), 'utf8');
const split = await readFile(new URL('../plugins/tools/splitpdf.js', import.meta.url), 'utf8');
const toJpg = await readFile(new URL('../plugins/tools/pdftojpg.js', import.meta.url), 'utf8');

test('PDF merge caps file, session, page and output resources', () => {
  assert.match(merge, /MAX_FILE_BYTES = 20 \* 1024 \* 1024/);
  assert.match(merge, /MAX_SESSION_BYTES = 40 \* 1024 \* 1024/);
  assert.match(merge, /MAX_TOTAL_PAGES = 100/);
  assert.match(merge, /MAX_OUTPUT_BYTES = 50 \* 1024 \* 1024/);
  assert.match(merge, /sessionBytes \+ buf\.length > MAX_SESSION_BYTES/);
  assert.match(merge, /declaredPdfBytes > MAX_FILE_BYTES/);
  assert.match(merge, /totalPages > MAX_TOTAL_PAGES/);
});

test('PDF split caps input, page count, selected pages and output', () => {
  assert.match(split, /MAX_PDF_BYTES = 20 \* 1024 \* 1024/);
  assert.match(split, /MAX_PDF_PAGES = 100/);
  assert.match(split, /MAX_SELECTED_PAGES = 50/);
  assert.match(split, /MAX_OUTPUT_BYTES = 20 \* 1024 \* 1024/);
});

test('PDF to JPG caps transfer sizes and validates provider host', () => {
  assert.match(toJpg, /MAX_PDF_BYTES = 20 \* 1024 \* 1024/);
  assert.match(toJpg, /MAX_RESULT_BYTES = 50 \* 1024 \* 1024/);
  assert.match(toJpg, /maxBodyLength: MAX_PDF_BYTES \+ 1024 \* 1024/);
  assert.match(toJpg, /maxContentLength: MAX_RESULT_BYTES/);
  assert.match(toJpg, /serverUrl\.hostname\.endsWith\('\.ilovepdf\.com'\)/);
  assert.match(toJpg, /\{1,128\}/);
});
