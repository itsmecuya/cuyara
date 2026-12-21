import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../plugins/download/facebook.js', import.meta.url), 'utf8');

test('Facebook downloader validates Facebook input and bounds provider requests', () => {
  assert.match(source, /host === 'facebook\.com'/);
  assert.match(source, /host === 'fb\.watch'/);
  assert.match(source, /url\.protocol !== 'https:'/);
  assert.match(source, /timeout: 15000/);
  assert.match(source, /timeout: 20000/);
  assert.match(source, /maxContentLength: 2 \* 1024 \* 1024/);
});

test('Facebook media download is DNS-pinned, streamed and capped', () => {
  assert.match(source, /MAX_VIDEO_BYTES = 100 \* 1024 \* 1024/);
  assert.match(source, /resolvePublicHttpsTarget\(current\.toString\(\)\)/);
  assert.match(source, /createPinnedLookup\(hostname, addresses\)/);
  assert.match(source, /redirect: 'manual'/);
  assert.match(source, /Readable\.fromWeb\(response\.body\)/);
  assert.match(source, /received > MAX_VIDEO_BYTES/);
  assert.match(source, /randomUUID\(\)/);
  assert.match(source, /fs\.promises\.unlink\(tempFile\)/);
  assert.doesNotMatch(source, /responseType: 'arraybuffer'/);
});
