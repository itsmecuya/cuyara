import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const pdf = await readFile(new URL('../plugins/tools/pdf2img.js', import.meta.url), 'utf8');
const speedtest = await readFile(new URL('../plugins/tools/speedtest.js', import.meta.url), 'utf8');

test('PDF conversion uses argument-safe Ghostscript spawn, not a shell command', () => {
  assert.match(pdf, /spawn\('gs', \[/);
  assert.match(pdf, /'-dSAFER'/);
  assert.doesNotMatch(pdf, /exec\s*\(/);
  assert.doesNotMatch(pdf, /const gsCmd\s*=/);
});

test('PDF conversion bounds input, page count, output size, and runtime', () => {
  assert.match(pdf, /MAX_PDF_BYTES = 20 \* 1024 \* 1024/);
  assert.match(pdf, /MAX_PDF_PAGES = 30/);
  assert.match(pdf, /MAX_RENDER_BYTES = 50 \* 1024 \* 1024/);
  assert.match(pdf, /PDF_RENDER_TIMEOUT_MS = 60_000/);
  assert.match(pdf, /MAX_PDF_PAGES \+ 1/);
  assert.match(pdf, /child\.kill\('SIGKILL'\)/);
  assert.match(pdf, /setInterval\(\(\) =>/);
  assert.match(pdf, /declaredPdfBytes > MAX_PDF_BYTES/);
});

test('PDF conversion cleans generated files when conversion fails', () => {
  assert.match(pdf, /page_.*jpg/);
  assert.match(pdf, /fs\.unlinkSync\(path\.join\('\/tmp', f\)\)/);
});

test('Speedtest runs fixed arguments without a shell and enforces a timeout', () => {
  assert.match(speedtest, /spawn\('speedtest-cli', \['--simple'\]/);
  assert.match(speedtest, /shell: false/);
  assert.match(speedtest, /SPEEDTEST_TIMEOUT_MS = 30_000/);
  assert.match(speedtest, /SPEEDTEST_OUTPUT_LIMIT = 16 \* 1024/);
  assert.match(speedtest, /totalOutputBytes > SPEEDTEST_OUTPUT_LIMIT/);
  assert.match(speedtest, /child\.kill\('SIGKILL'\)/);
  assert.doesNotMatch(speedtest, /execPromise|exec\s*\(/);
});
