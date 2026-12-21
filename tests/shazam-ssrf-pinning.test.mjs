import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../plugins/tools/shazam.js', import.meta.url), 'utf8');

test('Shazam validates all DNS answers before creating a remote connection', () => {
  assert.match(source, /addresses\.some\(\(\{ address \}\) => !isPublicAddress\(address\)\)/);
  assert.match(source, /return \{ url, addresses: addresses\.map/);
});

test('Shazam pins the validated DNS answer into the Undici connection lookup', () => {
  assert.match(source, /import \{ Agent \} from 'undici'/);
  assert.match(source, /function createPinnedDispatcher\(hostname, addresses\)/);
  assert.match(source, /String\(host\)\.toLowerCase\(\) !== pinnedHost/);
  assert.match(source, /if \(options\?\.all\) callback\(null, pinned\)/);
  assert.match(source, /else callback\(null, pinned\[0\]\.address, pinned\[0\]\.family\)/);
  assert.match(source, /fetch\(target\.url, \{\s*dispatcher,/);
});

test('each redirect is revalidated and receives a fresh pinned dispatcher', () => {
  assert.match(source, /target = await validateRemoteAudioUrl\(new URL\(location, target\.url\)\.href\)/);
  assert.match(source, /const dispatcher = createPinnedDispatcher\(target\.url\.hostname, target\.addresses\)/);
  assert.match(source, /redirect: 'manual'/);
  assert.match(source, /redirect === MAX_REDIRECTS/);
});

test('remote audio download retains timeout and strict streamed byte cap', () => {
  assert.match(source, /AbortSignal\.timeout\(15000\)/);
  assert.match(source, /declared > MAX_REMOTE_AUDIO_BYTES/);
  assert.match(source, /total > MAX_REMOTE_AUDIO_BYTES/);
  assert.match(source, /writeFile\(destination, Buffer\.concat\(chunks, total\), \{ flag: 'wx' \}\)/);
});
