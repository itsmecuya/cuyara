import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../plugins/download/githubdl.js', import.meta.url), 'utf8');

test('GitHub downloader validates source and redirects', () => {
  assert.match(source, /parsed\.hostname\.toLowerCase\(\) !== 'github\.com'/);
  assert.match(source, /ALLOWED_ARCHIVE_HOSTS = new Set\(\['github\.com', 'codeload\.github\.com'\]\)/);
  assert.match(source, /MAX_REDIRECTS = 3/);
  assert.match(source, /redirect: 'manual'/);
  assert.match(source, /current\.protocol !== 'https:'/);
});

test('GitHub downloader streams archives with strict byte and time limits', () => {
  assert.match(source, /MAX_ARCHIVE_BYTES = 100 \* 1024 \* 1024/);
  assert.match(source, /DOWNLOAD_TIMEOUT_MS = 60000/);
  assert.match(source, /REQUEST_TIMEOUT_MS = 15000/);
  assert.match(source, /Readable\.fromWeb\(response\.body\)/);
  assert.match(source, /received > MAX_ARCHIVE_BYTES/);
  assert.match(source, /createWriteStream\(tmpFile, \{ flags: 'wx' \}\)/);
  assert.match(source, /fs\.promises\.unlink\(tmpFile\)/);
});
