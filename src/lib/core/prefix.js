/**
 * CUYARA Pro — Flexible Case-Insensitive Multi-Prefix Parser
 * Original Developer: SURYA ALFARIZKY — @ITSME.CUYA
 *
 * Mendukung prefix: @, !, #, ., , serta mode tanpa prefix (no-prefix).
 * Mode tanpa prefix HANYA mengeksekusi command yang terdaftar secara eksplisit
 * untuk menghindari konflik dengan percakapan biasa.
 */

export const SUPPORTED_PREFIXES = Object.freeze(["@", "!", "#", ".", ","]);

/**
 * Normalisasi konfigurasi prefix.
 */
export function normalizePrefixConfig(input = {}) {
  const rawList = Array.isArray(input.prefixes) && input.prefixes.length
    ? input.prefixes
    : SUPPORTED_PREFIXES;

  const cleaned = [...new Set(
    rawList
      .map((p) => String(p ?? "").trim())
      .filter((p) => p.length > 0 && p.length <= 3),
  )];

  // Pastikan seluruh prefix bawaan tersedia bila tidak dikosongkan eksplisit
  const prefixes = cleaned.length ? cleaned : [...SUPPORTED_PREFIXES];
  // Urutkan prefix lebih panjang terlebih dahulu untuk mencegah tabrakan parsial
  prefixes.sort((a, b) => b.length - a.length);

  return {
    prefixes,
    primary: prefixes.includes(String(input.primary || "").trim())
      ? String(input.primary).trim()
      : (prefixes.includes(".") ? "." : prefixes[0]),
    noPrefix: input.noPrefix !== undefined ? Boolean(input.noPrefix) : true,
    caseSensitive: false,
  };
}

/**
 * Cek apakah token adalah nama command yang valid (huruf/angka/_/-).
 */
function isValidCommandToken(token) {
  return /^[a-zA-Z][a-zA-Z0-9_-]{0,48}$/.test(token);
}

/**
 * Parse body pesan menggunakan prefix fleksibel case-insensitive.
 *
 * @param {string} body - Isi pesan mentah
 * @param {object} [options]
 * @param {string[]} [options.prefixes] - Daftar prefix aktif (default: @ ! # . ,)
 * @param {boolean} [options.noPrefix] - Izinkan tanpa prefix untuk command terdaftar
 * @param {Set<string>|string[]} [options.registeredCommands] - Daftar command & alias yang valid (wajib untuk noPrefix)
 * @returns {{isCommand: boolean, command: string, prefix: string, args: string[], text: string, fullArgs: string, matchedNoPrefix: boolean}}
 */
export function parseFlexibleCommand(body, options = {}) {
  const empty = {
    isCommand: false,
    command: "",
    prefix: "",
    args: [],
    text: "",
    fullArgs: "",
    matchedNoPrefix: false,
  };

  if (typeof body !== "string") return empty;
  const trimmed = body.trim();
  if (!trimmed) return empty;

  const cfg = normalizePrefixConfig({
    prefixes: options.prefixes,
    noPrefix: options.noPrefix,
  });

  // 1. Cek prefix eksplisit (urut terpanjang dulu, case-insensitive untuk teks command)
  for (const p of cfg.prefixes) {
    if (!trimmed.startsWith(p)) continue;

    const afterPrefix = trimmed.slice(p.length);
    // Hindari konflik teks biasa seperti ", saya mau tanya" atau ". halo" atau "..".
    if (!afterPrefix || /^\s/.test(afterPrefix)) continue;

    const parts = afterPrefix.trim().split(/\s+/);
    const rawCmd = parts[0] || "";
    if (!isValidCommandToken(rawCmd)) continue;

    const command = rawCmd.toLowerCase();
    const args = parts.slice(1);
    const text = afterPrefix.trim().slice(rawCmd.length).trim();

    return {
      isCommand: true,
      command,
      prefix: p,
      args,
      text,
      fullArgs: text,
      matchedNoPrefix: false,
    };
  }

  // 2. Mode tanpa prefix: HANYA cocokkan command yang terdaftar secara eksplisit
  if (cfg.noPrefix) {
    const rawSet = options.registeredCommands;
    const regSet = rawSet instanceof Set
      ? rawSet
      : Array.isArray(rawSet)
        ? new Set(rawSet.map((c) => String(c || "").toLowerCase()))
        : null;

    if (regSet && regSet.size > 0) {
      const parts = trimmed.split(/\s+/);
      const rawCmd = parts[0] || "";
      const lowerCmd = rawCmd.toLowerCase();
      if (isValidCommandToken(rawCmd) && regSet.has(lowerCmd)) {
        const args = parts.slice(1);
        const text = trimmed.slice(rawCmd.length).trim();
        return {
          isCommand: true,
          command: lowerCmd,
          prefix: "",
          args,
          text,
          fullArgs: text,
          matchedNoPrefix: true,
        };
      }
    }
  }

  return empty;
}
