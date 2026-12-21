import fs from "fs";
import path from "path";

const root = process.cwd();
const checks = [];

function addCheck(name, ok, detail, level = "ERROR") {
  checks.push({ name, ok, detail, level });
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
addCheck("Node.js >= 22", Number(process.versions.node.split(".")[0]) >= 22, `Current: v${process.versions.node}`);
addCheck("Chart bundle built", fs.existsSync(path.join(root, "public/vendor/activity-chart.js")), "public/vendor/activity-chart.js");
addCheck("PWA manifest", fs.existsSync(path.join(root, "public/manifest.json")), "public/manifest.json");
addCheck("Service worker", fs.existsSync(path.join(root, "public/sw.js")), "public/sw.js");
addCheck("Capacitor config", fs.existsSync(path.join(root, "capacitor.config.json")), "capacitor.config.json");
addCheck("Server entry", fs.existsSync(path.join(root, "server.js")), "server.js");
addCheck("Bot runtime", fs.existsSync(path.join(root, "bot-runtime.js")), "bot-runtime.js");

const nativeDeps = [
  { name: "sharp", abiRisk: "high", reason: "Requires libvips/arm64-v8a prebuild or pure-JS fallback" },
  { name: "@napi-rs/canvas", abiRisk: "supported", reason: "Official @napi-rs/canvas-android-arm64 Skia addon is pinned and preserved in the Android bundle" },
  { name: "@roamhq/wrtc", abiRisk: "high", reason: "WebRTC native addon unsupported on stock nodejs-mobile" },
  { name: "ffmpeg-static", abiRisk: "high", reason: "Linux x64 binary bundled; needs Android ffmpeg-kit/arm64 binary" },
  { name: "@ffmpeg-installer/ffmpeg", abiRisk: "high", reason: "Linux binary bundled; needs Android ffmpeg-kit/arm64 binary" },
];
const presentNative = nativeDeps.filter((d) => pkg.dependencies?.[d.name] && d.name !== "@napi-rs/canvas");

const lockPath = path.join(root, "package-lock.json");
const lock = fs.existsSync(lockPath) ? JSON.parse(fs.readFileSync(lockPath, "utf8")) : null;
const canvasVersion = lock?.packages?.["node_modules/@napi-rs/canvas"]?.version;
const androidCanvas = lock?.packages?.["node_modules/@napi-rs/canvas-android-arm64"];
const androidCanvasReady = Boolean(
  canvasVersion && androidCanvas?.version === canvasVersion &&
  androidCanvas?.cpu?.includes("arm64") && androidCanvas?.os?.includes("android")
);
addCheck(
  "NAPI Canvas Android ARM64 binary",
  androidCanvasReady,
  androidCanvasReady
    ? `@napi-rs/canvas ${canvasVersion} has matching Android ARM64 addon ${androidCanvas.version}`
    : "Missing or mismatched @napi-rs/canvas-android-arm64 entry in package-lock.json",
);

// Scan application source for eager imports of desktop-only native addons.
// Android packaging deliberately strips these binaries; a static import can
// prevent the entire plugin registry from loading before a command is invoked.
// Dynamic import() is intentionally excluded: it runs only when its containing
// code path executes and is used by guarded loaders and individual commands.
const sourceRoots = ["plugins", "src"];
const sourceExtensions = new Set([".js", ".mjs", ".cjs", ".ts", ".mts", ".cts"]);
const forbiddenPackages = [
  "sharp",
  "@roamhq/wrtc",
  "ffmpeg-static",
  "@ffmpeg-installer/ffmpeg",
];
const eagerNativeImports = [];
const directFfmpegExecutions = [];
function walkSource(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSource(full);
      continue;
    }
    if (!entry.isFile() || !sourceExtensions.has(path.extname(entry.name))) continue;
    const source = fs.readFileSync(full, "utf8");
    for (const dependency of forbiddenPackages) {
      const escaped = dependency.replaceAll(".", "\\.");
      const eagerPattern = new RegExp(
        "import\\s+[^\\n;]*?from\\s*['\\\"]" + escaped + "(?:/[^'\\\"]*)?['\\\"]",
      );
      const sideEffectPattern = new RegExp("import\\s*['\\\"]" + escaped + "(?:/[^'\\\"]*)?['\\\"]");
      const commonJsPattern = new RegExp("require\\s*\\(\\s*['\\\"]" + escaped + "(?:/[^'\\\"]*)?['\\\"]\\s*\\)");
      if (eagerPattern.test(source) || sideEffectPattern.test(source) || commonJsPattern.test(source)) {
        eagerNativeImports.push(`${full}: ${dependency}`);
      }
    }
    // Catch commands that bypass the shared FFmpeg resolver entirely.
    // Android has no desktop ffmpeg executable in PATH; route these calls
    // through executeNativeFfmpeg() or a platform-aware adapter.
    const directFfmpegPattern = /\b(?:spawn|exec|execFile|execFileAsync|execFileSync|spawnSync)\s*\(\s*(['"`])ffmpeg\1/;
    if (directFfmpegPattern.test(source)) directFfmpegExecutions.push(full);
  }
}
for (const rootDir of sourceRoots) walkSource(path.join(root, rootDir));
addCheck(
  "No eager desktop-native imports",
  eagerNativeImports.length === 0,
  eagerNativeImports.length
    ? eagerNativeImports.join("; ")
    : "No static imports or top-level require() calls of stripped Sharp/WebRTC/desktop FFmpeg packages in plugins/ or src/",
);

addCheck(
  "No direct desktop FFmpeg process calls",
  directFfmpegExecutions.length === 0,
  directFfmpegExecutions.length
    ? directFfmpegExecutions.join("; ")
    : "No direct spawn/exec calls targeting desktop ffmpeg in plugins/ or src/",
);

addCheck(
  "Native dependency audit",
  true,
  presentNative.length
    ? `${presentNative.length} native modules need arm64-v8a build or fallback: ${presentNative.map((d) => d.name).join(", ")}`
    : "No heavy native modules detected",
  "WARN",
);

const hasGradleProject = fs.existsSync(path.join(root, "android/app/build.gradle"));
addCheck(
  "Android Gradle project",
  hasGradleProject,
  hasGradleProject ? "android/app/build.gradle present (com.cuyara.pro)" : "android/app/build.gradle missing",
);

const hasEmbeddedLibNode =
  fs.existsSync(path.join(root, "android/app/src/main/cpp/prebuilt/arm64-v8a/libnode.so")) ||
  fs.existsSync(path.join(root, "android/app/src/main/jniLibs/arm64-v8a/libnode.so")) ||
  fs.existsSync(path.join(root, "android/app/src/main/cpp/prebuilt/arm64-v8a/libnode.so"));
addCheck(
  "Embedded Android Node.js runtime",
  hasEmbeddedLibNode,
  hasEmbeddedLibNode
    ? "arm64-v8a libnode.so present"
    : "NOT BUILT YET — run .github/workflows/build-node-android-arm64.yml with NDK r27c to build real arm64-v8a libnode.so.",
  "WARN",
);

const wfPath = path.join(root, ".github/workflows/android-apk.yml");
if (fs.existsSync(wfPath)) {
  const wf = fs.readFileSync(wfPath, "utf8");
  const hasPush = /^\s*push:/m.test(wf);
  const hasDispatch = wf.includes("workflow_dispatch");
  addCheck("GitHub Actions workflow", hasPush && hasDispatch, "Scoped push Debug validation plus manual Debug/Release controls");
  const preservesAndroidCanvas =
    wf.includes("@napi-rs/canvas-android-arm64") &&
    wf.includes('! -path "$DEST/node_modules/@napi-rs/canvas-android-arm64/*"');
  addCheck(
    "Android bundle preserves NAPI Canvas addon",
    preservesAndroidCanvas,
    preservesAndroidCanvas
      ? "Android Skia .node payload is retained while desktop platform binaries are stripped"
      : "Android Canvas binary preservation rule is missing",
  );
}

const nativeWfPath = path.join(root, ".github/workflows/build-node-android-arm64.yml");
addCheck(
  "Native Node.js ARM64 workflow",
  fs.existsSync(nativeWfPath),
  fs.existsSync(nativeWfPath)
    ? ".github/workflows/build-node-android-arm64.yml present"
    : "Missing Phase 2B native build workflow",
  "WARN",
);

const strictNative = process.argv.includes("--strict-native");
let failed = 0;
let warnings = 0;
for (const c of checks) {
  let badge = "PASS";
  if (!c.ok) {
    if (c.level === "WARN" && !strictNative) {
      badge = "WARN";
      warnings++;
    } else {
      badge = "FAIL";
      failed++;
    }
  } else if (c.level === "WARN") {
    badge = "WARN";
    warnings++;
  }
  console.log(`[${badge}] ${c.name} — ${c.detail}`);
}
if (failed > 0) process.exit(1);
console.log(`\nAndroid compatibility check complete (${checks.length} checks, ${warnings} warnings, 0 failures).`);

