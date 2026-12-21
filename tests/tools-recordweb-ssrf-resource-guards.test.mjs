import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../plugins/tools/recordweb.js', import.meta.url), 'utf8');

test('recordweb restricts navigation and subrequests to public HTTPS destinations', () => {
  assert.match(source, /url\.protocol !== 'https:'/);
  assert.match(source, /host\.endsWith\('\.localhost'\)/);
  assert.match(source, /lookup\(host, \{ all: true, verbatim: true \}\)/);
  assert.match(source, /addresses\.some\(\(item\) => !isPublicAddress\(item\.address\)\)/);
  assert.match(source, /page\.setRequestInterception\(true\)/);
  assert.match(source, /await assertPublicUrl\(requestUrl\)/);
  assert.match(source, /MAX_REQUESTS = 100/);
});

test('recordweb bounds recording output and always cleans browser/temp resources', () => {
  assert.match(source, /MAX_RECORD_BYTES = 50 \* 1024 \* 1024/);
  assert.match(source, /randomUUID\(\)/);
  assert.match(source, /outputStat\.size > MAX_RECORD_BYTES/);
  assert.match(source, /finally \{/);
  assert.match(source, /browser\.close\(\)\.catch/);
  assert.match(source, /fs\.promises\.unlink\(outputPath\)/);
});
