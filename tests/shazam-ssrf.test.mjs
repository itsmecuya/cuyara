import test from 'node:test';
import assert from 'node:assert/strict';
import { createPinnedLookup, isPublicAddress, resolvePublicHttpsTarget } from '../src/lib/system/safe-remote-audio.js';

test('public address classifier rejects private, loopback, link-local and reserved IPs', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.1.1', '100.64.0.1', '224.0.0.1', '::1', 'fc00::1', 'fe80::1', '::ffff:192.168.1.1', '64:ff9b::808:808', '2001:db8::1', '2001:20::1', '2002:0808:0808::1', '3fff::1']) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true);
});

test('URL validator requires HTTPS and rejects credentials and local hosts', async () => {
  await assert.rejects(resolvePublicHttpsTarget('http://example.com/a', async () => [{ address: '8.8.8.8', family: 4 }]), /HTTPS/);
  await assert.rejects(resolvePublicHttpsTarget('https://user:pass@example.com/a', async () => [{ address: '8.8.8.8', family: 4 }]), /HTTPS/);
  await assert.rejects(resolvePublicHttpsTarget('https://printer.local/a'), /HTTPS/);
  await assert.rejects(resolvePublicHttpsTarget('https://localhost/a'), /HTTPS/);
});

test('URL validator rejects DNS answers containing any non-public address', async () => {
  const resolver = async () => [
    { address: '8.8.8.8', family: 4 },
    { address: '127.0.0.1', family: 4 },
  ];
  await assert.rejects(resolvePublicHttpsTarget('https://audio.example/file.mp3', resolver), /privat/);
});

test('URL validator returns the resolved public addresses for pinning', async () => {
  const resolver = async (host, options) => {
    assert.equal(host, 'audio.example');
    assert.equal(options.all, true);
    return [{ address: '8.8.8.8', family: 4 }];
  };
  const target = await resolvePublicHttpsTarget('https://audio.example/file.mp3', resolver);
  assert.equal(target.hostname, 'audio.example');
  assert.equal(target.addresses[0].address, '8.8.8.8');
});

test('pinned lookup never performs a second DNS resolution and enforces hostname/family', async () => {
  const pinned = createPinnedLookup('audio.example', [{ address: '8.8.8.8', family: 4 }, { address: '2606:4700:4700::1111', family: 6 }]);
  const all = await new Promise((resolve, reject) => pinned('audio.example', { all: true }, (err, result) => err ? reject(err) : resolve(result)));
  assert.deepEqual(all.map((item) => item.address), ['8.8.8.8', '2606:4700:4700::1111']);
  const one = await new Promise((resolve, reject) => pinned('audio.example', { family: 4 }, (err, address, family) => err ? reject(err) : resolve({ address, family })));
  assert.deepEqual(one, { address: '8.8.8.8', family: 4 });
  await assert.rejects(new Promise((resolve, reject) => pinned('attacker.example', {}, (err, ...args) => err ? reject(err) : resolve(args))), /Hostname berubah/);
});
