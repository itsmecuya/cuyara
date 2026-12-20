/**
 * CUYARA Pro — Official GitHub Releases Update Checker
 * Developer: SURYA ALFARIZKY — @ITSME.CUYA
 *
 * Memeriksa release terbaru dari repositori resmi https://github.com/itsmecuya/CUYARA,
 * mencegah downgrade, memfilter asset APK yang sesuai, menyediakan validasi
 * SHA-256 checksum bila tersedia, dan tidak pernah mengklaim silent install.
 */

import crypto from "node:crypto";

export const OFFICIAL_REPO = "itsmecuya/CUYARA";
export const OFFICIAL_RELEASES_URL = `https://github.com/${OFFICIAL_REPO}/releases`;

/**
 * Parse versi semver sederhana (mis. "v1.2.3-beta.1" atau "1.0.0").
 */
export function parseSemver(raw) {
  const cleaned = String(raw || "").trim().replace(/^v/i, "");
  const match = cleaned.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || "",
    normalized: `${match[1]}.${match[2]}.${match[3]}${match[4] ? `-${match[4]}` : ""}`,
  };
}

/**
 * Bandingkan dua string semver.
 * Mengembalikan: 1 jika a > b, -1 jika a < b, 0 jika sama, null jika tidak valid.
 */
export function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return null;

  for (const key of ["major", "minor", "patch"]) {
    if (pa[key] > pb[key]) return 1;
    if (pa[key] < pb[key]) return -1;
  }

  // Rilis stabil > prerelease pada versi angka sama
  if (!pa.prerelease && pb.prerelease) return 1;
  if (pa.prerelease && !pb.prerelease) return -1;
  if (pa.prerelease && pb.prerelease) {
    if (pa.prerelease > pb.prerelease) return 1;
    if (pa.prerelease < pb.prerelease) return -1;
  }
  return 0;
}

/**
 * Validasi apakah URL berasal dari HTTPS GitHub resmi.
 */
export function isTrustedReleaseUrl(urlStr) {
  try {
    const parsed = new URL(String(urlStr || ""));
    if (parsed.protocol !== "https:") return false;
    return [
      "github.com",
      "api.github.com",
      "objects.githubusercontent.com",
      "release-assets.githubusercontent.com",
    ].includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Pilih asset APK yang sesuai (tolak non-APK/unsigned/debug jika ada release).
 */
export function selectApkAsset(assets = []) {
  if (!Array.isArray(assets)) return { apkAsset: null, checksumAsset: null };

  const validApks = assets.filter((a) => {
    const name = String(a?.name || "").toLowerCase();
    const url = String(a?.browser_download_url || "");
    if (!name.endsWith(".apk")) return false;
    if (name.includes("unsigned")) return false;
    return isTrustedReleaseUrl(url);
  });

  // Prioritas: release -> cuyara-pro -> arm64-v8a -> non-debug -> pertama
  const scored = validApks
    .map((a) => {
      const name = String(a.name || "").toLowerCase();
      let score = 0;
      if (name.includes("release")) score += 40;
      if (name.includes("cuyara-pro") || name.includes("cuyara_pro")) score += 25;
      if (name.includes("arm64")) score += 15;
      if (name.includes("debug")) score -= 30;
      return { asset: a, score };
    })
    .sort((x, y) => y.score - x.score);

  const apkAsset = scored[0]?.asset
    ? {
        name: scored[0].asset.name,
        size: Number(scored[0].asset.size || 0),
        downloadUrl: scored[0].asset.browser_download_url,
        contentType: scored[0].asset.content_type || "application/vnd.android.package-archive",
        digest: typeof scored[0].asset.digest === "string" ? scored[0].asset.digest : null,
      }
    : null;

  const checksumRaw = assets.find((a) => {
    const name = String(a?.name || "").toLowerCase();
    const url = String(a?.browser_download_url || "");
    const isChecksum = name.endsWith(".sha256") || name.endsWith(".sha256.txt") || name.includes("checksums");
    return isChecksum && isTrustedReleaseUrl(url);
  });

  const checksumAsset = checksumRaw
    ? {
        name: checksumRaw.name,
        downloadUrl: checksumRaw.browser_download_url,
      }
    : null;

  return { apkAsset, checksumAsset };
}

/**
 * Verifikasi SHA-256 buffer APK dengan perbandingan constant-time.
 */
export function verifySha256(buffer, expectedHex) {
  if (!Buffer.isBuffer(buffer) && !(buffer instanceof Uint8Array)) {
    return { ok: false, reason: "invalid_buffer" };
  }
  const cleanExpected = String(expectedHex || "")
    .trim()
    .replace(/^sha256:/i, "")
    .toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(cleanExpected)) {
    return { ok: false, reason: "invalid_expected_hash" };
  }
  const actual = crypto.createHash("sha256").update(buffer).digest("hex");
  const match = crypto.timingSafeEqual(
    Buffer.from(actual, "hex"),
    Buffer.from(cleanExpected, "hex"),
  );
  return { ok: match, actual, expected: cleanExpected, reason: match ? "verified" : "mismatch" };
}

/**
 * Evaluasi metadata release terhadap versi saat ini (tanpa downgrade).
 */
export function evaluateRelease(currentVersion, release) {
  const curParsed = parseSemver(currentVersion);
  const curDisplay = curParsed?.normalized || String(currentVersion || "1.0.0");

  if (!release || typeof release !== "object" || !release.tag_name) {
    return {
      ok: true,
      status: "no_release",
      currentVersion: curDisplay,
      latestVersion: null,
      updateAvailable: false,
      downgradeBlocked: false,
      changelog: "",
      releaseUrl: OFFICIAL_RELEASES_URL,
      apkAsset: null,
      checksumAsset: null,
      requiresUserConfirmation: true,
      message: "Belum ada release APK publik di repositori resmi GitHub.",
    };
  }

  const latestParsed = parseSemver(release.tag_name);
  if (!latestParsed) {
    return {
      ok: false,
      status: "invalid_release_tag",
      currentVersion: curDisplay,
      latestVersion: String(release.tag_name),
      updateAvailable: false,
      downgradeBlocked: false,
      changelog: String(release.body || "").slice(0, 4000),
      releaseUrl: isTrustedReleaseUrl(release.html_url) ? release.html_url : OFFICIAL_RELEASES_URL,
      apkAsset: null,
      checksumAsset: null,
      requiresUserConfirmation: true,
      message: "Format versi release tidak valid dan dilewati demi keamanan.",
    };
  }

  const cmp = compareSemver(latestParsed.normalized, curDisplay);
  const { apkAsset, checksumAsset } = selectApkAsset(release.assets || []);
  const releaseUrl = isTrustedReleaseUrl(release.html_url) ? release.html_url : OFFICIAL_RELEASES_URL;

  if (cmp === null || cmp === 0) {
    return {
      ok: true,
      status: "up_to_date",
      currentVersion: curDisplay,
      latestVersion: latestParsed.normalized,
      updateAvailable: false,
      downgradeBlocked: false,
      publishedAt: release.published_at || null,
      changelog: String(release.body || "").slice(0, 4000),
      releaseUrl,
      apkAsset: null,
      checksumAsset: null,
      requiresUserConfirmation: true,
      message: `Aplikasi sudah menggunakan versi terbaru (v${curDisplay}).`,
    };
  }

  if (cmp < 0) {
    return {
      ok: true,
      status: "up_to_date",
      currentVersion: curDisplay,
      latestVersion: latestParsed.normalized,
      updateAvailable: false,
      downgradeBlocked: true,
      publishedAt: release.published_at || null,
      changelog: "",
      releaseUrl,
      apkAsset: null,
      checksumAsset: null,
      requiresUserConfirmation: true,
      message: `Versi terpasang (v${curDisplay}) lebih baru dari release publik (v${latestParsed.normalized}). Downgrade dicegah.`,
    };
  }

  return {
    ok: true,
    status: apkAsset ? "update_available" : "update_missing_apk",
    currentVersion: curDisplay,
    latestVersion: latestParsed.normalized,
    updateAvailable: Boolean(apkAsset),
    downgradeBlocked: false,
    publishedAt: release.published_at || null,
    changelog: String(release.body || "").slice(0, 4000),
    releaseUrl,
    apkAsset,
    checksumAsset,
    requiresUserConfirmation: true,
    installMethod: "android_package_installer",
    message: apkAsset
      ? `Pembaruan tersedia: v${curDisplay} → v${latestParsed.normalized}. Instalasi membutuhkan konfirmasi pengguna melalui Android Package Installer resmi.`
      : `Release v${latestParsed.normalized} ditemukan, tetapi belum memiliki file APK yang sesuai.`,
  };
}

/**
 * Periksa release terbaru dari GitHub Releases resmi.
 */
export async function checkLatestRelease({
  currentVersion = "1.0.0",
  repo = OFFICIAL_REPO,
  fetchImpl = globalThis.fetch,
  timeoutMs = 8000,
} = {}) {
  const safeRepo = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(repo || ""))
    ? String(repo)
    : OFFICIAL_REPO;
  const endpoint = `https://api.github.com/repos/${safeRepo}/releases/latest`;

  if (typeof fetchImpl !== "function") {
    return {
      ok: false,
      status: "error",
      currentVersion: String(currentVersion),
      updateAvailable: false,
      releaseUrl: OFFICIAL_RELEASES_URL,
      message: "HTTP fetch tidak tersedia di runtime ini.",
    };
  }

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetchImpl(endpoint, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "CUYARA-Pro-Updater/1.0.0",
      },
      signal: controller?.signal,
    });

    if (res.status === 404) {
      return evaluateRelease(currentVersion, null);
    }
    if (!res.ok) {
      return {
        ok: false,
        status: "error",
        currentVersion: String(currentVersion),
        updateAvailable: false,
        releaseUrl: OFFICIAL_RELEASES_URL,
        httpStatus: res.status,
        message: res.status === 403
          ? "Batas permintaan GitHub API tercapai sementara. Silakan coba beberapa saat lagi atau buka halaman Releases."
          : `Gagal memeriksa pembaruan (HTTP ${res.status}).`,
      };
    }

    const release = await res.json();
    return evaluateRelease(currentVersion, release);
  } catch (err) {
    return {
      ok: false,
      status: "error",
      currentVersion: String(currentVersion),
      updateAvailable: false,
      releaseUrl: OFFICIAL_RELEASES_URL,
      message: err?.name === "AbortError"
        ? "Koneksi ke GitHub Releases melebihi batas waktu."
        : "Tidak dapat terhubung ke GitHub Releases. Periksa koneksi internet Anda.",
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
