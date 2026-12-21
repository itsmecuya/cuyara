import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const audioSticker = await readFile(new URL('../plugins/sticker/sticker2.js', import.meta.url), 'utf8');
const engine = await readFile(new URL('../src/lib/system/elysia-engine.js', import.meta.url), 'utf8');

test('audio sticker video encoder is compatible with FFmpeg 9', () => {
  assert.doesNotMatch(audioSticker, /["']-vsync["']/);
  assert.match(audioSticker, /["']fps=\$\{fps\}/);
  assert.match(audioSticker, /["']-c:v["'],\s*["']libwebp["']/);
});

test('static image sticker conversion explicitly retains alpha in WebP output', () => {
  assert.match(engine, /pad=512:512:\(ow-iw\)\/2:\(oh-ih\)\/2:color=0x00000000,format=yuva420p/);
  assert.match(engine, /["']-pix_fmt["'],\s*["']yuva420p["']/);
});
