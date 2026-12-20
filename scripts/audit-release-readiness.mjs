/**
 * CUYARA Pro — Release Readiness Audit Script
 * Honestly reports source export readiness and Android native runtime blockers.
 * Developer: SURYA ALFARIZKY — @ITSME.CUYA
 */

import fs from "node:fs";
import path from "node:path";

const report = {
  checked: [],
  warnings: [],
  blockers: [],
};

function exists(rel) {
  return fs.existsSync(path.resolve(rel));
}

function read(rel) {
  return fs.readFileSync(path.resolve(rel), "utf8");
}

function pass(label, detail) {
  report.checked.push({ status: "PASS", label, detail });
}

function warn(label, detail) {
  report.warnings.push({ status: "WARN", label, detail });
}

function block(label, detail) {
  report.blockers.push({ status: "BLOCKER", label, detail });
}

// 1. package.json & package-lock.json sync
const pkg = JSON.parse(read("package.json"));
if (exists("package-lock.json")) {
  const lock = JSON.parse(read("package-lock.json"));
  const rootDeps = lock.packages?.[""]?.dependencies || {};
  const stale = ["puppeteer", "puppeteer-screen-recorder"].filter((name) => name in rootDeps);
  if (stale.length > 0) {
    block("Lockfile Sync", `Stale deps found in package-lock.json root: ${stale.join(", ")}`);
  } else {
    const pkgDeps = Object.keys(pkg.dependencies || {});
    const missingInLock = pkgDeps.filter((d) => !(d in rootDeps));
    if (missingInLock.length > 0) {
      block("Lockfile Sync", `Dependencies missing in package-lock.json: ${missingInLock.join(", ")}`);
    } else {
      pass("Lockfile Sync", `package-lock.json root synced (${pkgDeps.length} dependencies, no puppeteer)`);
    }
  }
} else {
  block("Lockfile Sync", "package-lock.json missing");
}

if (exists("bun.lock")) {
  warn("Secondary Lockfile", "bun.lock present alongside package-lock.json; CI uses npm ci --omit=dev");
}

// 2. .gitignore secret & runtime exclusions
const gitignore = exists(".gitignore") ? read(".gitignore") : "";
const requiredIgnoreRules = [".env", "!.env.example", "session/", "database/", "*.keystore", "*.jks"];
const missingRules = requiredIgnoreRules.filter((rule) => !gitignore.includes(rule));
if (missingRules.length === 0) {
  pass(".gitignore Secrets", "Excludes .env, session/, database/, *.keystore, *.jks (keeps .env.example)");
} else {
  block(".gitignore Secrets", `Missing ignore rules: ${missingRules.join(", ")}`);
}

// 3. Auto-Follow UI absence check
const publicFiles = ["public/index.html", "public/app.js"];
const autoFollowControlHits = [];
for (const file of publicFiles) {
  const content = read(file);
  if (/auto-follow-(toggle|input|editor|save|btn|switch)/i.test(content)) {
    autoFollowControlHits.push(file);
  }
}
if (autoFollowControlHits.length === 0) {
  pass("Auto-Follow Built-in", "No Auto-Follow toggle/editor/settings UI found in public/");
} else {
  block("Auto-Follow Built-in", `Unexpected Auto-Follow controls in: ${autoFollowControlHits.join(", ")}`);
}

// 4. Forbidden leftovers: plugins/utama & active StoryWatcher calls
if (exists("plugins/utama")) {
  block("Forbidden Directory", "plugins/utama still exists");
} else {
  pass("Forbidden Directory", "plugins/utama is absent");
}

const connSrc = read("src/connection.js");
const activeStoryCall = connSrc
  .split(/\r?\n/)
  .filter((line) => !line.trim().startsWith("//") && !line.trim().startsWith("*"))
  .some((line) => /handleStoryWatcherStatus\s*\(/.test(line));
if (activeStoryCall) {
  block("StoryWatcher Removal", "Active handleStoryWatcherStatus() call detected in src/connection.js");
} else {
  pass("StoryWatcher Removal", "No active handleStoryWatcherStatus() call in src/connection.js");
}

// 5. License status (CCPL v1.0 blocker check)
// Do not treat UNLICENSED or a Core-only CCPL text as an approved CUYARA Pro license.
const licenseText = exists("LICENSE") ? read("LICENSE") : "";
const hasApprovedProLicense =
  pkg.license === "SEE LICENSE IN LICENSE" &&
  /CUYARA PRO/i.test(licenseText) &&
  /com\.cuyara\.pro/i.test(licenseText) &&
  !/RELEASE BLOCKER|SCOPE NOT YET APPROVED|PENDING/i.test(licenseText);
if (!hasApprovedProLicense) {
  block(
    "License (CCPL v1.0)",
    `package.json license="${pkg.license}"; an owner-approved license explicitly covering com.cuyara.pro is still required`
  );
} else {
  pass("License", "Owner-approved license explicitly covers CUYARA Pro");
}

// 6. Android native runtime & libnode.so check
const hasAndroidDir = exists("android/app/build.gradle");
const hasLibNode =
  exists("android/app/src/main/jniLibs/arm64-v8a/libnode.so") ||
  exists("android-setup/jniLibs/arm64-v8a/libnode.so") ||
  exists("android/app/src/main/cpp/prebuilt/arm64-v8a/libnode.so");

if (!hasAndroidDir) {
  block(
    "Android Gradle Project",
    "No android/ Gradle project committed (CI scaffolds Capacitor dynamically; Kotlin files are .template)"
  );
} else {
  pass("Android Gradle Project", "android/app/build.gradle found");
}

if (!hasLibNode) {
  block(
    "Embedded Node Runtime",
    "arm64-v8a/libnode.so is NOT bundled — Capacitor alone cannot execute Node.js bot-runtime.js on Android"
  );
} else {
  pass("Embedded Node Runtime", "arm64-v8a/libnode.so present");
}

// 7. Native npm dependencies report
const lock = exists("package-lock.json") ? JSON.parse(read("package-lock.json")) : {};
const canvasVersion = lock.packages?.["node_modules/@napi-rs/canvas"]?.version;
const androidCanvas = lock.packages?.["node_modules/@napi-rs/canvas-android-arm64"];
const androidWorkflow = exists(".github/workflows/android-apk.yml")
  ? read(".github/workflows/android-apk.yml")
  : "";
const canvasReady = Boolean(
  canvasVersion &&
  androidCanvas?.version === canvasVersion &&
  androidCanvas?.cpu?.includes("arm64") &&
  androidCanvas?.os?.includes("android") &&
  androidWorkflow.includes("@napi-rs/canvas-android-arm64") &&
  androidWorkflow.includes('! -path "$DEST/node_modules/@napi-rs/canvas-android-arm64/*"')
);
if (pkg.dependencies?.["@napi-rs/canvas"]) {
  if (canvasReady) {
    pass("NAPI Canvas Android ARM64", `@napi-rs/canvas ${canvasVersion} and matching Android ARM64 addon are pinned and preserved`);
  } else {
    block("NAPI Canvas Android ARM64", "Android Canvas binary is missing, mismatched, or removed during asset bundling");
  }
}

const ffmpegAar = exists("android/ffmpegkitnext-maven/com/arthenica/ffmpeg-kit-next/9.0.0/ffmpeg-kit-next-9.0.0.aar");
if (ffmpegAar) {
  pass("FFmpegKitNext Android AAR", "Official FFmpegKitNext 9.0.0 ARM64 AAR is present in the local Maven repository");
} else {
  warn("FFmpegKitNext Android AAR", "AAR not present in this build context; native FFmpeg media commands are not runtime-validated");
}

const nativeDeps = [
  { name: "sharp", impact: "Desktop-only optional fallback; Android image operations use FFmpeg/Canvas adapters" },
  { name: "@roamhq/wrtc", impact: "Optional real-time communication plugin; Android use-site/fallback still requires device QA" },
  { name: "ffmpeg-static", impact: "Desktop-only binary fallback; Android uses FFmpegKitNext AAR" },
  { name: "@ffmpeg-installer/ffmpeg", impact: "Desktop-only binary fallback; Android uses FFmpegKitNext AAR" },
];
for (const dep of nativeDeps) {
  if (pkg.dependencies?.[dep.name]) {
    warn(`Native Dep: ${dep.name}`, dep.impact);
  }
}

// 8. GitHub Actions workflow sanity
if (exists(".github/workflows/android-apk.yml")) {
  const wf = read(".github/workflows/android-apk.yml");
  const hasDispatch = wf.includes("workflow_dispatch");
  const hasPush = /^\s*push:/m.test(wf);
  const checksSecrets = [
    "ANDROID_KEYSTORE_BASE64",
    "ANDROID_KEYSTORE_PASSWORD",
    "ANDROID_KEY_ALIAS",
    "ANDROID_KEY_PASSWORD",
  ].every((s) => wf.includes(s));
  if (hasDispatch && hasPush && checksSecrets) {
    pass("CI Workflow", "Scoped push Debug validation and manual Debug/Release controls; 4 required signing secrets validated");
  } else {
    block("CI Workflow", "Missing push/workflow_dispatch trigger or signing secret checks");
  }
} else {
  block("CI Workflow", ".github/workflows/android-apk.yml missing");
}

// 9. Print summary
console.log("=== CUYARA Pro Release Readiness Audit ===");
for (const item of report.checked) {
  console.log(`[PASS]    ${item.label}: ${item.detail}`);
}
for (const item of report.warnings) {
  console.log(`[WARN]    ${item.label}: ${item.detail}`);
}
for (const item of report.blockers) {
  console.log(`[BLOCKER] ${item.label}: ${item.detail}`);
}

console.log(
  `\nSummary: ${report.checked.length} passed, ${report.warnings.length} warnings, ${report.blockers.length} release blockers.`
);
console.log(
  report.blockers.length > 0
    ? "Verdict: NOT READY — RELEASE BLOCKERS REMAIN (source export ready with documented limitations)."
    : "Verdict: READY FOR RELEASE BUILD."
);

if (process.argv.includes("--strict") && report.blockers.length > 0) {
  process.exit(1);
}
