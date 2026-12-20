/**
 * CUYARA Pro — Developer & Owner Role Authorization
 * Original Developer: SURYA ALFARIZKY — @ITSME.CUYA
 *
 * Role developer bawaan bersifat transparan dan dilindungi pada level backend
 * agar tidak dapat dihapus atau diduplikasi melalui variasi format nomor.
 * Pengguna tetap dapat menambahkan dan menghapus nomor owner tambahan miliknya.
 */

export const DEVELOPER_NUMBERS_RAW = Object.freeze([
  "628172300004",
  "08172300004",
]);

/**
 * Normalisasi nomor telepon / JID WhatsApp ke format internasional angka saja.
 * Contoh:
 *   "08172300004" -> "628172300004"
 *   "+62 817-230-0004" -> "628172300004"
 *   "628172300004:12@s.whatsapp.net" -> "628172300004"
 */
export function normalizePhoneNumber(raw) {
  if (!raw) return "";
  const stripped = String(raw)
    .trim()
    .split(":")[0]
    .split("@")[0]
    .replace(/\D/g, "");
  if (!stripped) return "";
  if (stripped.startsWith("0")) return `62${stripped.slice(1)}`;
  if (stripped.startsWith("8")) return `62${stripped}`;
  return stripped;
}

export const DEVELOPER_NUMBERS = Object.freeze(
  [...new Set(DEVELOPER_NUMBERS_RAW.map(normalizePhoneNumber).filter(Boolean))],
);

const DEVELOPER_SET = new Set(DEVELOPER_NUMBERS);

/** Periksa apakah nomor/JID adalah developer bawaan CUYARA Pro. */
export function isDeveloper(input) {
  const norm = normalizePhoneNumber(input);
  if (!norm) return false;
  return DEVELOPER_SET.has(norm);
}

/**
 * Normalisasi dan deduplikasi daftar owner.
 * Nomor developer selalu dipertahankan pada posisi teratas tanpa duplikasi.
 */
export function sanitizeOwnerList(list = [], opts = {}) {
  const includeDeveloper = opts.includeDeveloper !== false;
  const seen = new Set();
  const out = [];

  if (includeDeveloper) {
    for (const dev of DEVELOPER_NUMBERS) {
      if (!seen.has(dev)) {
        seen.add(dev);
        out.push(dev);
      }
    }
  }

  const items = Array.isArray(list) ? list : [list];
  for (const item of items) {
    const norm = normalizePhoneNumber(item);
    if (!norm || norm.length < 7 || norm.length > 16) continue;
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }

  return out;
}

/**
 * Hapus owner tambahan secara aman dengan perlindungan penuh role developer.
 */
export function removeOwnerSafely(list = [], target) {
  const norm = normalizePhoneNumber(target);
  if (!norm) {
    return { ok: false, reason: "invalid_number", error: "Nomor owner tidak valid.", owners: sanitizeOwnerList(list) };
  }
  if (DEVELOPER_SET.has(norm)) {
    return {
      ok: false,
      reason: "cannot_remove_developer",
      error: "Role developer bawaan (+628172300004) dilindungi dan tidak dapat dihapus.",
      owners: sanitizeOwnerList(list),
    };
  }
  const current = sanitizeOwnerList(list);
  const next = current.filter((n) => n !== norm);
  return {
    ok: true,
    removed: current.length !== next.length,
    number: norm,
    owners: sanitizeOwnerList(next),
  };
}

/**
 * Tentukan role efektif pengguna: "developer" | "owner" | "bot" | "user".
 */
export function resolveRole(input, { owners = [], botNumber = "" } = {}) {
  const norm = normalizePhoneNumber(input);
  if (!norm) return "user";
  if (DEVELOPER_SET.has(norm)) return "developer";

  const normBot = normalizePhoneNumber(botNumber);
  if (normBot && norm === normBot) return "bot";

  const ownerSet = new Set(sanitizeOwnerList(owners, { includeDeveloper: false }));
  if (ownerSet.has(norm)) return "owner";

  return "user";
}

/**
 * Developer selalu memiliki hak setara atau lebih tinggi daripada owner.
 */
export function isEffectiveOwner(input, { owners = [], botNumber = "" } = {}) {
  const role = resolveRole(input, { owners, botNumber });
  return role === "developer" || role === "owner" || role === "bot";
}

/**
 * Otorisasi backend untuk mengelola daftar owner.
 * Pengguna biasa tidak bisa menambah/menghapus owner, dan owner tidak bisa menghapus developer.
 */
export function canManageOwners(actor = {}) {
  if (actor.isAuthenticatedAdmin === true) return true;
  if (actor.isDeveloper === true) return true;
  if (actor.isOwner === true) return true;
  if (isDeveloper(actor.sender || actor.number)) return true;
  return false;
}
