/**
 * CUYARA Pro — Original AMOLED Purple Brand Asset Generator
 * Developer: SURYA ALFARIZKY — @ITSME.CUYA
 *
 * Menghasilkan seluruh aset ikon aplikasi original CUYARA Pro (SVG, PWA,
 * Favicon, Android launcher mipmap, Adaptive icon, Splash screen, dan banner README)
 * menggunakan sharp. Tidak menyentuh LOGO developer maupun QRIS asli yang diunggah.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();

// Original CUYARA Pro Emblem SVG (rounded dark AMOLED background + geometric violet prism + "C" orbit + Pro crown spark)
function buildFullIconSvg({ size = 512, maskable = false, radius = 112 } = {}) {
  const pad = maskable ? 1.18 : 1.0;
  const rx = maskable ? 0 : radius;
  const view = maskable ? `-46 -46 ${512 + 92} ${512 + 92}` : "0 0 512 512";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${view}">
  <defs>
    <radialGradient id="cpBg" cx="35%" cy="22%" r="85%">
      <stop offset="0%" stop-color="#1E0B3B"/>
      <stop offset="52%" stop-color="#0B0417"/>
      <stop offset="100%" stop-color="#030107"/>
    </radialGradient>
    <linearGradient id="cpRim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#C084FC" stop-opacity="0.72"/>
      <stop offset="50%" stop-color="#7C3AED" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#9333EA" stop-opacity="0.62"/>
    </linearGradient>
    <linearGradient id="cpRing" x1="15%" y1="10%" x2="88%" y2="90%">
      <stop offset="0%" stop-color="#E9D5FF"/>
      <stop offset="38%" stop-color="#A855F7"/>
      <stop offset="100%" stop-color="#6D28D9"/>
    </linearGradient>
    <linearGradient id="cpSpark" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F5F3FF"/>
      <stop offset="55%" stop-color="#C084FC"/>
      <stop offset="100%" stop-color="#7C3AED"/>
    </linearGradient>
    <filter id="cpGlow" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="10" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect x="${maskable ? -46 : 0}" y="${maskable ? -46 : 0}" width="${maskable ? 604 : 512}" height="${maskable ? 604 : 512}" rx="${rx}" fill="url(#cpBg)"/>
  ${maskable ? "" : `<rect x="10" y="10" width="492" height="492" rx="${Math.max(0, rx - 8)}" fill="none" stroke="url(#cpRim)" stroke-width="5"/>`}
  <!-- Subtle geometric hex prism grid -->
  <polygon points="256,64 422,160 422,352 256,448 90,352 90,160" fill="#130829" fill-opacity="0.62" stroke="#7C3AED" stroke-opacity="0.28" stroke-width="3"/>
  <!-- Soft ambient halo -->
  <circle cx="256" cy="256" r="132" fill="#9333EA" fill-opacity="0.12" filter="url(#cpGlow)"/>
  <!-- Original CUYARA Pro orbital C mark -->
  <path d="M 342 174 A 118 118 0 1 0 342 338" fill="none" stroke="url(#cpRing)" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Pro ascending diamond-spark core (represents automation & pro tier) -->
  <path d="M 270 194 L 298 242 L 346 256 L 298 270 L 270 318 L 246 270 L 198 256 L 246 242 Z" fill="url(#cpSpark)" filter="url(#cpGlow)"/>
  <!-- Orbital satellite node -->
  <circle cx="384" cy="144" r="17" fill="#C084FC"/>
  <circle cx="384" cy="144" r="7.5" fill="#F5F3FF"/>
</svg>`;
}

// Adaptive foreground icon (transparent, centered inside Android 66/108 safe zone)
function buildAdaptiveForegroundSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="432" height="432" viewBox="0 0 432 432">
  <defs>
    <linearGradient id="afRing" x1="15%" y1="10%" x2="88%" y2="90%">
      <stop offset="0%" stop-color="#E9D5FF"/>
      <stop offset="40%" stop-color="#A855F7"/>
      <stop offset="100%" stop-color="#6D28D9"/>
    </linearGradient>
    <linearGradient id="afSpark" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F5F3FF"/>
      <stop offset="60%" stop-color="#C084FC"/>
      <stop offset="100%" stop-color="#7C3AED"/>
    </linearGradient>
  </defs>
  <g transform="translate(216 216) scale(0.56) translate(-256 -256)">
    <polygon points="256,64 422,160 422,352 256,448 90,352 90,160" fill="#130829" fill-opacity="0.72" stroke="#A855F7" stroke-opacity="0.45" stroke-width="5"/>
    <path d="M 342 174 A 118 118 0 1 0 342 338" fill="none" stroke="url(#afRing)" stroke-width="48" stroke-linecap="round"/>
    <path d="M 270 194 L 298 242 L 346 256 L 298 270 L 270 318 L 246 270 L 198 256 L 246 242 Z" fill="url(#afSpark)"/>
    <circle cx="384" cy="144" r="17" fill="#C084FC"/>
    <circle cx="384" cy="144" r="7.5" fill="#F5F3FF"/>
  </g>
</svg>`;
}

// Sleek README Header Banner SVG (AMOLED Purple)
function buildReadmeBannerSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360" viewBox="0 0 1280 360">
  <defs>
    <radialGradient id="bnBg" cx="24%" cy="48%" r="78%">
      <stop offset="0%" stop-color="#230E47"/>
      <stop offset="45%" stop-color="#0B0417"/>
      <stop offset="100%" stop-color="#020105"/>
    </radialGradient>
    <radialGradient id="bnGlow" cx="78%" cy="22%" r="48%">
      <stop offset="0%" stop-color="#9333EA" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#9333EA" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bnRing" x1="15%" y1="10%" x2="88%" y2="90%">
      <stop offset="0%" stop-color="#E9D5FF"/>
      <stop offset="40%" stop-color="#A855F7"/>
      <stop offset="100%" stop-color="#6D28D9"/>
    </linearGradient>
    <linearGradient id="bnText" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#C084FC"/>
      <stop offset="100%" stop-color="#7C3AED"/>
    </linearGradient>
    <pattern id="bnGrid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#C084FC" stroke-opacity="0.06" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1280" height="360" rx="22" fill="url(#bnBg)"/>
  <rect width="1280" height="360" rx="22" fill="url(#bnGlow)"/>
  <rect width="1280" height="360" rx="22" fill="url(#bnGrid)"/>
  <rect x="2" y="2" width="1276" height="356" rx="20" fill="none" stroke="#A855F7" stroke-opacity="0.32" stroke-width="2"/>

  <!-- Original Emblem -->
  <g transform="translate(88 76) scale(0.41)">
    <rect width="512" height="512" rx="112" fill="#0B0417" stroke="#A855F7" stroke-opacity="0.55" stroke-width="6"/>
    <polygon points="256,64 422,160 422,352 256,448 90,352 90,160" fill="#170A33" stroke="#7C3AED" stroke-opacity="0.45" stroke-width="4"/>
    <path d="M 342 174 A 118 118 0 1 0 342 338" fill="none" stroke="url(#bnRing)" stroke-width="46" stroke-linecap="round"/>
    <path d="M 272 198 L 302 246 L 352 256 L 302 266 L 272 314 L 248 266 L 204 256 L 248 246 Z" fill="#E9D5FF"/>
    <circle cx="364" cy="148" r="15" fill="#C084FC"/>
    <circle cx="364" cy="148" r="7" fill="#FFFFFF"/>
  </g>

  <!-- Title & Tagline -->
  <g transform="translate(340 120)">
    <rect x="0" y="-26" width="218" height="28" rx="8" fill="#1B0C36" stroke="#A855F7" stroke-opacity="0.48" stroke-width="1.2"/>
    <text x="14" y="-7" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="13" font-weight="700" letter-spacing="1.4" fill="#DDD6FE">AMOLED PURPLE EDITION</text>
    <text x="0" y="64" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="68" font-weight="800" letter-spacing="-1.5" fill="#F5F3FF">CUYARA <tspan fill="url(#bnText)">Pro</tspan></text>
    <text x="0" y="108" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22" font-weight="500" fill="#C4B5FD">WhatsApp Multi-Device Automation Control Center</text>
    <text x="0" y="142" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" fill="#A79BC4">com.cuyara.pro  ·  v1.0.0 (1)  ·  1.240+ Modular Plugins  ·  by @ITSME.CUYA</text>
  </g>

  <!-- Right subtle orbital lines -->
  <circle cx="1160" cy="180" r="130" fill="none" stroke="#9333EA" stroke-opacity="0.16" stroke-width="1.5"/>
  <circle cx="1160" cy="180" r="92" fill="none" stroke="#C084FC" stroke-opacity="0.2" stroke-width="1.5" stroke-dasharray="6 8"/>
  <circle cx="1070" cy="128" r="5" fill="#C084FC"/>
  <circle cx="1232" cy="240" r="4" fill="#9333EA"/>
</svg>`;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

async function writePng(svg, outPath, size) {
  ensureDir(path.dirname(outPath));
  await sharp(Buffer.from(svg))
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(outPath);
}

async function run() {
  const iconSvg = buildFullIconSvg({ size: 512, maskable: false, radius: 112 });
  const maskableSvg = buildFullIconSvg({ size: 512, maskable: true, radius: 0 });
  const fgSvg = buildAdaptiveForegroundSvg();
  const bannerSvg = buildReadmeBannerSvg();

  // Web & PWA icons
  fs.writeFileSync(path.join(ROOT, "public/icon.svg"), iconSvg, "utf8");
  await writePng(iconSvg, path.join(ROOT, "public/pwa-192x192.png"), 192);
  await writePng(iconSvg, path.join(ROOT, "public/pwa-512x512.png"), 512);
  await writePng(maskableSvg, path.join(ROOT, "public/pwa-maskable-512x512.png"), 512);
  await writePng(iconSvg, path.join(ROOT, "public/apple-touch-icon.png"), 180);

  // README brand assets
  ensureDir(path.join(ROOT, "assets/branding"));
  fs.writeFileSync(path.join(ROOT, "assets/branding/cuyara-pro-banner.svg"), bannerSvg, "utf8");
  await sharp(Buffer.from(bannerSvg)).resize(1280, 360).png({ compressionLevel: 9 }).toFile(path.join(ROOT, "assets/branding/cuyara-pro-banner.png"));
  await writePng(iconSvg, path.join(ROOT, "assets/branding/cuyara-pro-logo.png"), 512);
  await writePng(iconSvg, path.join(ROOT, "assets/branding/cuyara-pro-icon.png"), 256);

  // Android mipmap launcher icons (mdpi..xxxhdpi)
  const densities = [
    ["mipmap-mdpi", 48],
    ["mipmap-hdpi", 72],
    ["mipmap-xhdpi", 96],
    ["mipmap-xxhdpi", 144],
    ["mipmap-xxxhdpi", 192],
  ];
  for (const [folder, px] of densities) {
    const dir = path.join(ROOT, "android-setup/res", folder);
    await writePng(iconSvg, path.join(dir, "ic_launcher.png"), px);
    // Round icon (clipped circle)
    const circleMask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}"><circle cx="${px / 2}" cy="${px / 2}" r="${px / 2}" fill="#fff"/></svg>`);
    await sharp(Buffer.from(maskableSvg))
      .resize(px, px)
      .composite([{ input: circleMask, blend: "dest-in" }])
      .png()
      .toFile(path.join(dir, "ic_launcher_round.png"));
  }

  // Adaptive icon foreground + background + splash
  await writePng(fgSvg, path.join(ROOT, "android-setup/res/drawable/ic_launcher_foreground.png"), 432);
  await writePng(iconSvg, path.join(ROOT, "android-setup/res/drawable/splash_logo.png"), 512);

  const bgXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:fillColor="#030107" android:pathData="M0,0h108v108h-108z"/>
    <path android:fillColor="#16092D" android:pathData="M0,0L108,0L108,58C76,34 38,34 0,68Z"/>
</vector>
`;
  const anyDpiXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>
`;
  const splashBgXml = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/splash_bg_amoled_purple"/>
    <item android:gravity="center" android:width="160dp" android:height="160dp" android:drawable="@drawable/splash_logo"/>
</layer-list>
`;
  const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="splash_bg_amoled_purple">#030107</color>
    <color name="ic_launcher_background">#030107</color>
    <color name="colorPrimary">#9333EA</color>
    <color name="colorPrimaryDark">#07030F</color>
    <color name="colorAccent">#C084FC</color>
</resources>
`;

  ensureDir(path.join(ROOT, "android-setup/res/drawable"));
  ensureDir(path.join(ROOT, "android-setup/res/mipmap-anydpi-v26"));
  ensureDir(path.join(ROOT, "android-setup/res/values"));

  fs.writeFileSync(path.join(ROOT, "android-setup/res/drawable/ic_launcher_background.xml"), bgXml, "utf8");
  fs.writeFileSync(path.join(ROOT, "android-setup/res/drawable/splash_background.xml"), splashBgXml, "utf8");
  fs.writeFileSync(path.join(ROOT, "android-setup/res/mipmap-anydpi-v26/ic_launcher.xml"), anyDpiXml, "utf8");
  fs.writeFileSync(path.join(ROOT, "android-setup/res/mipmap-anydpi-v26/ic_launcher_round.xml"), anyDpiXml, "utf8");
  fs.writeFileSync(path.join(ROOT, "android-setup/res/values/cuyara_colors.xml"), colorsXml, "utf8");

  console.log("Generated CUYARA Pro AMOLED Purple brand assets successfully.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
