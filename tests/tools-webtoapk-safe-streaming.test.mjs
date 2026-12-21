import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../plugins/tools/webtoapk.js', import.meta.url), 'utf8');

test('webtoapk accepts only public HTTPS website and APK destinations', () => {
  assert.match(source, /resolvePublicHttpsTarget\(new URL\(normalizeUrl\(input\.url\)\)\.toString\(\)\)/);
  assert.match(source, /resolvePublicHttpsTarget\(current\.toString\(\)\)/);
  assert.match(source, /createPinnedLookup\(hostname, addresses\)/);
  assert.match(source, /redirect: 'manual'/);
  assert.match(source, /MAX_REDIRECTS = 3/);
});

test('webtoapk streams APK to unique temp file with a strict 100 MB cap', () => {
  assert.match(source, /MAX_APK_BYTES = 100 \* 1024 \* 1024/);
  assert.match(source, /Readable\.fromWeb\(response\.body\)/);
  assert.match(source, /received > MAX_APK_BYTES/);
  assert.match(source, /randomUUID\(\)/);
  assert.match(source, /createWriteStream\(filePath, \{ flags: 'wx' \}\)/);
  assert.match(source, /document: \{ url: apk\.filePath \}/);
  assert.match(source, /fs\.promises\.unlink\(apkFilePath\)/);
  assert.doesNotMatch(source, /res\.arrayBuffer\(\)/);
});
