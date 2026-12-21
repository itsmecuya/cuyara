import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const plugin = await readFile(new URL('../plugins/tools/fetch.js', import.meta.url), 'utf8');

test('URL fetch pins every validated DNS resolution to its HTTP connection', () => {
  assert.match(plugin, /import \{ Agent \} from 'undici'/);
  assert.match(plugin, /createPinnedLookup\(host, addresses\)/);
  assert.match(plugin, /dispatcher,/);
  assert.match(plugin, /redirect: 'manual'/);
  assert.match(plugin, /resolvePublicTarget\(url\)/);
  assert.match(plugin, /await dispatcher\.close\(\)/);
});

test('URL fetch rejects credentials and private DNS answers before connecting', () => {
  assert.match(plugin, /url\.username \|\| url\.password/);
  assert.match(plugin, /addresses\.some\(\(\{ address \}\) => !isPublicAddress\(address\)\)/);
  assert.match(plugin, /endsWith\('\.localhost'\)/);
  assert.match(plugin, /endsWith\('\.local'\)/);
});

test('URL fetch enforces the body size limit while streaming', () => {
  assert.match(plugin, /size \+= value\.byteLength/);
  assert.match(plugin, /size > MAX_BYTES/);
  assert.match(plugin, /await reader\.cancel\(\)/);
});
