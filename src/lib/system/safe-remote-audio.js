import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';

/** Reject non-public destinations before opening an outbound connection. */
export function isPublicAddress(address) {
  if (isIP(address) === 4) {
    const p = address.split('.').map(Number);
    const [a, b] = p;
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && (b === 0 || b === 88) && (b !== 88 || p[2] === 99)) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0 && p[2] === 113));
  }
  if (isIP(address) === 6) {
    const value = address.toLowerCase();
    if (value.startsWith('::ffff:')) {
      const mapped = value.slice(7);
      return isIP(mapped) === 4 && isPublicAddress(mapped);
    }
    // Only allow globally-routable unicast space (2000::/3), then exclude
    // protocol-assignment, documentation, 6to4 and other special-purpose blocks.
    const [firstGroup, secondGroup] = value.split(':');
    const first = Number.parseInt(firstGroup || '0', 16);
    const second = Number.parseInt(secondGroup || '0', 16);
    return first >= 0x2000 && first <= 0x3fff &&
      !(first === 0x2001 && second <= 0x01ff) &&
      !(first === 0x2001 && second === 0x0db8) &&
      first !== 0x2002 && first !== 0x3fff;
  }
  return false;
}

/**
 * Resolve once, reject mixed/private DNS answers, and return the exact addresses
 * that the HTTP connector must use. Inject resolver in tests.
 */
export async function resolvePublicHttpsTarget(raw, resolver = dnsLookup) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('URL audio tidak valid'); }
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (url.protocol !== 'https:' || url.username || url.password ||
      !hostname || hostname === 'localhost' ||
      hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
    throw new Error('URL audio harus HTTPS publik dan tidak boleh memakai kredensial');
  }
  const literalFamily = isIP(hostname);
  const addresses = literalFamily
    ? [{ address: hostname, family: literalFamily }]
    : await resolver(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error('URL audio mengarah ke alamat jaringan privat atau tidak valid');
  }
  return { url, hostname, addresses };
}

/**
 * undici's connector calls this lookup instead of resolving DNS again.
 * This closes the validation/fetch DNS-rebinding gap.
 */
export function createPinnedLookup(expectedHostname, addresses) {
  const pinned = addresses.map(({ address, family }) => ({
    address,
    family: family || isIP(address),
  }));
  return (hostname, options, callback) => {
    if (String(hostname).toLowerCase() !== expectedHostname.toLowerCase()) {
      callback(new Error('Hostname berubah setelah validasi DNS'));
      return;
    }
    const family = Number(options?.family || 0);
    const candidates = family ? pinned.filter((item) => item.family === family) : pinned;
    if (!candidates.length) {
      callback(new Error('Tidak ada alamat DNS tervalidasi untuk keluarga IP yang diminta'));
      return;
    }
    if (options?.all) callback(null, candidates);
    else callback(null, candidates[0].address, candidates[0].family);
  };
}
