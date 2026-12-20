/**
 * CUYARA Pro — Visual Identity, Real Assets, Updater & Documentation Tests
 * Developer: SURYA ALFARIZKY — @ITSME.CUYA
 */

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  parseSemver,
  compareSemver,
  selectApkAsset,
  verifySha256,
  evaluateRelease,
  checkLatestRelease,
} from "../src/lib/system/app-updater.js";

function sha256File(p) {
  return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}

function githubSlug(heading) {
  return heading
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

// ---------------------------------------------------------------------------
// 1. Real Uploaded Developer Logo & QRIS Byte Equality
// ---------------------------------------------------------------------------

test("Uploaded developer logo and official QRIS are copied byte-for-byte without modification", () => {
  const logoSrc = "public/assets/aistudio/logo_a83bf424.png";
  const logoDst = "public/assets/developer-logo.png";
  const qrisSrc = "public/assets/aistudio/qris_5b19eafb.jpg";
  const qrisDst = "public/assets/qris.jpg";

  assert.equal(fs.existsSync(logoDst), true);
  assert.equal(fs.existsSync(qrisDst), true);
  assert.equal(sha256File(logoDst), sha256File(logoSrc));
  assert.equal(sha256File(qrisDst), sha256File(qrisSrc));
});

// ---------------------------------------------------------------------------
// 2. About Page Exact Copy, Real Assets, QRIS Lightbox & AMOLED Purple Theme
// ---------------------------------------------------------------------------

test("About page removes old developer role text and contains exact new tagline, real logo, QRIS zoom & download", () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  assert.equal(html.includes("Role developer bawaan"), false);
  assert.equal(
    html.includes(
      "Visionary Thinker | Entrepreneurial Mindset | Tech Explorer Exploring the intersection of Technology, Business, Economics, Psychology, Law, Agriculture &amp; Hum",
    ),
    true,
  );
  assert.equal(html.includes('/assets/developer-logo.png'), true);
  assert.equal(html.includes('/assets/qris.jpg'), true);
  assert.equal(html.includes('id="btn-qris-enlarge"'), true);
  assert.equal(html.includes('download="CUYARA-Pro-QRIS.jpg"'), true);
  assert.equal(html.includes('id="qris-modal"'), true);
  assert.equal(html.includes('id="btn-check-update"'), true);
  assert.equal(html.includes('data-accent="amoled-purple"'), true);
  assert.equal(html.includes("QRIS Resmi Menunggu File Asli"), false);
});

test("AMOLED Purple visual identity, PWA icons, and Android resources exist", () => {
  const css = fs.readFileSync("public/styles.css", "utf8");
  assert.equal(css.includes("#030303"), true);
  assert.equal(css.includes("#0b0b0e"), true);
  assert.equal(css.includes("#9333ea"), true);
  assert.equal(css.includes("#c084fc"), true);

  const html = fs.readFileSync("public/index.html", "utf8");
  assert.equal(html.includes('id="log-search"'), true);

  const manifest = JSON.parse(fs.readFileSync("public/manifest.json", "utf8"));
  assert.equal(manifest.theme_color, "#030303");
  assert.equal(manifest.background_color, "#030303");

  const cap = JSON.parse(fs.readFileSync("capacitor.config.json", "utf8"));
  assert.equal(cap.appId, "com.cuyara.pro");
  assert.equal(cap.android.backgroundColor, "#030303");

  const gitignore = fs.readFileSync(".gitignore", "utf8");
  for (const rule of [".env", "!.env.example", "session/", "database/", "*.keystore", "*.jks", ".playwright-cli/"]) {
    assert.equal(gitignore.includes(rule), true, `Missing .gitignore rule: ${rule}`);
  }

  const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
  const rootDeps = lock.packages?.[""]?.dependencies || {};
  assert.equal("puppeteer" in rootDeps, false);
  assert.equal("puppeteer-screen-recorder" in rootDeps, false);

  const requiredAssets = [
    "public/icon.svg",
    "public/pwa-192x192.png",
    "public/pwa-512x512.png",
    "public/pwa-maskable-512x512.png",
    "public/apple-touch-icon.png",
    "android-setup/res/mipmap-mdpi/ic_launcher.png",
    "android-setup/res/mipmap-hdpi/ic_launcher.png",
    "android-setup/res/mipmap-xhdpi/ic_launcher.png",
    "android-setup/res/mipmap-xxhdpi/ic_launcher.png",
    "android-setup/res/mipmap-xxxhdpi/ic_launcher.png",
    "android-setup/res/drawable/ic_launcher_foreground.png",
    "android-setup/res/drawable/ic_launcher_background.xml",
    "android-setup/res/drawable/splash_logo.png",
    "android-setup/res/drawable/splash_background.xml",
    "android-setup/res/mipmap-anydpi-v26/ic_launcher.xml",
    "android-setup/PermissionsOnboarding.kt.template",
    "android-setup/AppUpdateHelper.kt.template",
    "scripts/audit-release-readiness.mjs",
  ];
  for (const rel of requiredAssets) {
    assert.equal(fs.existsSync(rel) && fs.statSync(rel).size > 0, true, `Missing or empty asset: ${rel}`);
  }
});

// ---------------------------------------------------------------------------
// 3. GitHub Releases Updater (Semver, Anti-Downgrade, Asset Filter, SHA-256)
// ---------------------------------------------------------------------------

test("Semver parser and comparison work accurately across stable and prerelease versions", () => {
  assert.equal(parseSemver("v1.2.3")?.normalized, "1.2.3");
  assert.equal(compareSemver("1.0.1", "1.0.0"), 1);
  assert.equal(compareSemver("1.0.0", "1.0.1"), -1);
  assert.equal(compareSemver("v1.0.0", "1.0.0"), 0);
  assert.equal(compareSemver("1.0.0", "1.0.0-beta.1"), 1);
  assert.equal(compareSemver("invalid", "1.0.0"), null);
});

test("Updater selects valid APK asset, ignores unsigned/non-APK, and prevents downgrades", () => {
  const assets = [
    { name: "source.zip", browser_download_url: "https://github.com/itsmecuya/CUYARA/releases/download/v1.2.0/source.zip" },
    { name: "cuyara-pro-unsigned.apk", browser_download_url: "https://github.com/itsmecuya/CUYARA/releases/download/v1.2.0/cuyara-pro-unsigned.apk" },
    { name: "cuyara-pro-release-arm64.apk", size: 25000000, browser_download_url: "https://github.com/itsmecuya/CUYARA/releases/download/v1.2.0/cuyara-pro-release-arm64.apk" },
    { name: "cuyara-pro-release-arm64.apk.sha256", browser_download_url: "https://github.com/itsmecuya/CUYARA/releases/download/v1.2.0/cuyara-pro-release-arm64.apk.sha256" },
    { name: "evil.apk", browser_download_url: "https://untrusted.example.com/evil.apk" },
  ];

  const picked = selectApkAsset(assets);
  assert.equal(picked.apkAsset?.name, "cuyara-pro-release-arm64.apk");
  assert.equal(picked.checksumAsset?.name, "cuyara-pro-release-arm64.apk.sha256");

  const newer = evaluateRelease("1.0.0", {
    tag_name: "v1.2.0",
    body: "Release notes",
    html_url: "https://github.com/itsmecuya/CUYARA/releases/tag/v1.2.0",
    assets,
  });
  assert.equal(newer.status, "update_available");
  assert.equal(newer.updateAvailable, true);
  assert.equal(newer.requiresUserConfirmation, true);

  const older = evaluateRelease("2.0.0", { tag_name: "v1.2.0", assets });
  assert.equal(older.updateAvailable, false);
  assert.equal(older.downgradeBlocked, true);
});

test("Updater verifies SHA-256 checksums strictly and handles mocked GitHub API responses", async () => {
  const payload = Buffer.from("mock-apk-bytes");
  const expected = crypto.createHash("sha256").update(payload).digest("hex");
  assert.equal(verifySha256(payload, expected).ok, true);
  assert.equal(verifySha256(payload, `sha256:${expected}`).ok, true);
  assert.equal(verifySha256(payload, "0".repeat(64)).ok, false);

  const res404 = await checkLatestRelease({
    currentVersion: "1.0.0",
    fetchImpl: async () => ({ status: 404, ok: false }),
  });
  assert.equal(res404.status, "no_release");
  assert.equal(res404.updateAvailable, false);
});

// ---------------------------------------------------------------------------
// 4. Documentation Files, Relative Image Paths & Internal README Anchors
// ---------------------------------------------------------------------------

test("All repository documentation files exist and every README link/image resolves locally", () => {
  for (const doc of ["README.md", "CHANGELOG.md", "CODE_OF_CONDUCT.md", "CONTRIBUTING.md", "SECURITY.md", "LICENSE"]) {
    assert.equal(fs.existsSync(doc) && fs.statSync(doc).size > 0, true, `Missing doc file: ${doc}`);
  }

  const readme = fs.readFileSync("README.md", "utf8");
  const headings = new Set(
    readme
      .split(/\r?\n/)
      .filter((line) => /^#{1,6}\s+/.test(line))
      .map((line) => githubSlug(line.replace(/^#{1,6}\s+/, ""))),
  );

  // Check internal #anchor links
  const anchorMatches = [...readme.matchAll(/\]\(#([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(anchorMatches.length >= 20, "Expected Table of Contents anchors in README.md");
  for (const anchor of anchorMatches) {
    assert.equal(headings.has(anchor), true, `Broken README anchor: #${anchor}`);
  }

  // Check local relative file/image references
  const imgSrcMatches = [...readme.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  for (const src of imgSrcMatches) {
    if (/^https?:\/\//i.test(src)) continue;
    assert.equal(fs.existsSync(src) && fs.statSync(src).size > 0, true, `Broken README image src: ${src}`);
  }

  const relLinkMatches = [...readme.matchAll(/\]\((?!https?:\/\/|#|mailto:)([^)]+)\)/g)].map((m) => m[1]);
  for (const rel of relLinkMatches) {
    const cleanPath = path.resolve(rel.split("#")[0]);
    assert.equal(fs.existsSync(cleanPath), true, `Broken README relative link: ${rel}`);
  }

  // Ensure README embeds no temporary URLs
  assert.equal(readme.includes("ai.google.dev/static"), false);
  assert.equal(readme.includes("docs/assets/"), false);
});
