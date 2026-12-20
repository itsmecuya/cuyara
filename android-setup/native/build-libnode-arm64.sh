#!/usr/bin/env bash
# CUYARA Pro — Reproducible Node.js 22 LTS arm64-v8a Build Script (Phase 2B)
# Platform: Android | ABI: arm64-v8a | Default Node.js: v22.22.0 LTS | NDK: r27c (API 26+)
# Requires Linux x86_64 host with Android NDK r27c+, Python 3, Make, ~20 GB free disk, >= 8 GB RAM.
# NEVER emits fake/placeholder libnode.so binaries.

set -euo pipefail

NODE_VERSION="${NODE_VERSION:-22.22.0}"
NDK_API="${NDK_API:-26}"
ABI="arm64-v8a"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Resolve the script path before any later `cd` into the Node.js source tree.
SCRIPT_FILE="$SCRIPT_DIR/$(basename "${BASH_SOURCE[0]}")"
if [ ! -r "$SCRIPT_FILE" ]; then
  echo "ERROR: Build script path is not readable: $SCRIPT_FILE" >&2
  exit 1
fi
WORK_DIR="${WORK_DIR:-$SCRIPT_DIR/.build-node-$NODE_VERSION}"
OUT_DIR="${OUT_DIR:-$SCRIPT_DIR/prebuilt/$ABI}"
REPORT_FILE="$OUT_DIR/build-report.md"
USE_CCACHE="${USE_CCACHE:-1}"
KEEP_BUILD_TREE="${KEEP_BUILD_TREE:-1}"

SCRIPT_START_TS=$(date +%s)
log_phase() {
  local elapsed=$(( $(date +%s) - SCRIPT_START_TS ))
  echo "[+${elapsed}s] $*"
}

if [ -z "${ANDROID_NDK_HOME:-}" ] || [ ! -d "$ANDROID_NDK_HOME" ]; then
  echo "ERROR: ANDROID_NDK_HOME belum diset atau direktori tidak ditemukan." >&2
  echo "Pasang Android NDK r27c (27.2.12479018) lalu jalankan ulang script ini." >&2
  exit 1
fi

for tool in curl tar python3 make sha256sum gcc g++ ar ranlib nm; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "ERROR: Tool '$tool' tidak ditemukan di PATH." >&2
    exit 1
  fi
done

HOST_CC_BIN="$(command -v gcc)"
HOST_CXX_BIN="$(command -v g++)"
HOST_AR_BIN="$(command -v ar)"
HOST_RANLIB_BIN="$(command -v ranlib)"
HOST_NM_BIN="$(command -v nm)"

TOOLCHAIN="$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64"
TARGET_CC="$TOOLCHAIN/bin/aarch64-linux-android${NDK_API}-clang"
TARGET_CXX="$TOOLCHAIN/bin/aarch64-linux-android${NDK_API}-clang++"
TARGET_AR="$TOOLCHAIN/bin/llvm-ar"
TARGET_RANLIB="$TOOLCHAIN/bin/llvm-ranlib"
READELF="$TOOLCHAIN/bin/llvm-readelf"
NM="$TOOLCHAIN/bin/llvm-nm"
CPUFEATURES_DIR="$ANDROID_NDK_HOME/sources/android/cpufeatures"

for bin in "$TARGET_CC" "$TARGET_CXX" "$TARGET_AR" "$TARGET_RANLIB" "$READELF" "$NM"; do
  if [ ! -x "$bin" ]; then
    echo "ERROR: NDK toolchain binary tidak ditemukan/tidak executable: $bin" >&2
    exit 1
  fi
done

for f in "$CPUFEATURES_DIR/cpu-features.c" "$CPUFEATURES_DIR/cpu-features.h"; do
  if [ ! -f "$f" ]; then
    echo "ERROR: Android NDK cpufeatures source tidak ditemukan: $f" >&2
    exit 1
  fi
done

log_phase "=== CUYARA Pro: Building Node.js v${NODE_VERSION} for Android ${ABI} (API ${NDK_API}) ==="
echo "NDK: ${ANDROID_NDK_HOME}"
echo "OUT: ${OUT_DIR}"
echo "HOST CC/CXX/AR: ${HOST_CC_BIN} / ${HOST_CXX_BIN} / ${HOST_AR_BIN}"
echo "TARGET CC/CXX/AR: ${TARGET_CC} / ${TARGET_CXX} / ${TARGET_AR}"

mkdir -p "$WORK_DIR" "$OUT_DIR/include"
TARBALL="node-v${NODE_VERSION}.tar.xz"
URL="https://nodejs.org/dist/v${NODE_VERSION}/${TARBALL}"
SHASUMS_URL="https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt"

if [ ! -f "$WORK_DIR/$TARBALL" ]; then
  log_phase "Mengunduh ${TARBALL}..."
  curl -fsSL "$URL" -o "$WORK_DIR/$TARBALL"
else
  log_phase "Menggunakan tarball cache: $WORK_DIR/$TARBALL"
fi
curl -fsSL "$SHASUMS_URL" -o "$WORK_DIR/SHASUMS256.txt"

EXPECTED_SHA=$(grep "  ${TARBALL}\$" "$WORK_DIR/SHASUMS256.txt" | awk '{print $1}')
ACTUAL_SHA=$(sha256sum "$WORK_DIR/$TARBALL" | awk '{print $1}')
if [ -z "$EXPECTED_SHA" ] || [ "$EXPECTED_SHA" != "$ACTUAL_SHA" ]; then
  echo "ERROR: Verifikasi SHA-256 tarball Node.js gagal! expected=${EXPECTED_SHA} actual=${ACTUAL_SHA}" >&2
  exit 1
fi
log_phase "SHA-256 tarball terverifikasi: ${ACTUAL_SHA}"

SRC_DIR="$WORK_DIR/node-v${NODE_VERSION}"
if [ ! -d "$SRC_DIR" ]; then
  log_phase "Mengekstrak ${TARBALL}..."
  tar -xf "$WORK_DIR/$TARBALL" -C "$WORK_DIR"
fi

# Optional ccache wrapper shims (keeps compiler path single-token for configure.py/GYP)
CC_HOST_USE="$HOST_CC_BIN"
CXX_HOST_USE="$HOST_CXX_BIN"
CC_TARGET_USE="$TARGET_CC"
CXX_TARGET_USE="$TARGET_CXX"
if [ "$USE_CCACHE" = "1" ] && command -v ccache >/dev/null 2>&1; then
  CCACHE_SHIM_DIR="$WORK_DIR/ccache-shims"
  mkdir -p "$CCACHE_SHIM_DIR"
  export CCACHE_DIR="${CCACHE_DIR:-$WORK_DIR/ccache}"
  mkdir -p "$CCACHE_DIR"
  make_shim() {
    local name="$1"
    local real="$2"
    cat > "$CCACHE_SHIM_DIR/$name" <<SHIM
#!/usr/bin/env bash
exec ccache "$real" "\$@"
SHIM
    chmod +x "$CCACHE_SHIM_DIR/$name"
  }
  make_shim "host-gcc" "$HOST_CC_BIN"
  make_shim "host-g++" "$HOST_CXX_BIN"
  make_shim "target-clang" "$TARGET_CC"
  make_shim "target-clang++" "$TARGET_CXX"
  CC_HOST_USE="$CCACHE_SHIM_DIR/host-gcc"
  CXX_HOST_USE="$CCACHE_SHIM_DIR/host-g++"
  CC_TARGET_USE="$CCACHE_SHIM_DIR/target-clang"
  CXX_TARGET_USE="$CCACHE_SHIM_DIR/target-clang++"
  log_phase "ccache aktif (CCACHE_DIR=${CCACHE_DIR})"
else
  log_phase "ccache tidak aktif (USE_CCACHE=${USE_CCACHE})"
fi

cd "$SRC_DIR"

# Keep host tools (mksnapshot/generators) strictly native to the Ubuntu x86_64 runner.
# IMPORTANT: APPEND NDK toolchain bin (matching upstream android_configure.py), NEVER prepend,
# so host gcc/g++ never accidentally resolves NDK llvm ld/ar/as/nm ahead of /usr/bin.
# Also explicitly set AR_host/RANLIB_host/NM_host so GYP make.py never falls back to target AR (llvm-ar).
export ANDROID_NDK_HOME
export PATH="$PATH:$TOOLCHAIN/bin"
export CC_host="$CC_HOST_USE"
export CXX_host="$CXX_HOST_USE"
export LINK_host="$HOST_CXX_BIN"
export AR_host="$HOST_AR_BIN"
export RANLIB_host="$HOST_RANLIB_BIN"
export NM_host="$HOST_NM_BIN"
export CFLAGS_host=""
export CXXFLAGS_host=""
export LDFLAGS_host=""

export CC_target="$CC_TARGET_USE"
export CXX_target="$CXX_TARGET_USE"
export LINK_target="$TARGET_CXX"
export AR_target="$TARGET_AR"
export RANLIB_target="$TARGET_RANLIB"
export NM_target="$NM"

# configure.py & GYP make.py map CC/CXX/LINK/AR/CFLAGS/CXXFLAGS/LDFLAGS to the target toolset.
export CC="$CC_TARGET_USE"
export CXX="$CXX_TARGET_USE"
export LINK="$TARGET_CXX"
export AR="$TARGET_AR"
export RANLIB="$TARGET_RANLIB"
export CFLAGS="-fPIC -D__ANDROID_API__=${NDK_API}"
export CXXFLAGS="-fPIC -D__ANDROID_API__=${NDK_API}"
export LDFLAGS="-Wl,-z,max-page-size=16384"
export GYP_DEFINES="target_arch=arm64 v8_target_arch=arm64 android_target_arch=arm64 host_os=linux OS=android android_ndk_path=$ANDROID_NDK_HOME"

# Apply narrowly scoped, idempotent Android cross-build fixes to verified Node.js v22.22.0 source:
# 1) tools/v8_gypfiles/v8.gyp: include Android when _toolset=="host" and host_arch=="x64"
#    so host mksnapshot compiles handler-inside-posix.cc, handler-outside-posix.cc,
#    and handler-outside-simulator.cc (matching V8 trap-handler.h simulator mode on x64 host).
#    Android ARM64 target keeps V8_TRAP_HANDLER_SUPPORTED false (never enabled on target).
# 2) deps/zlib/android-cpu-features.c + deps/zlib/zlib.gyp: compile NDK cpu-features.c
#    for target zlib on Android so android_getCpuFeatures is defined (ARMV8_OS_ANDROID).
# 3) common.gypi: enforce -Wl,-z,max-page-size=16384 specifically on Android target toolset
#    so 16 KB PT_LOAD alignment never depends solely on global LDFLAGS forwarding.
log_phase "Menerapkan & memverifikasi patch Android Node.js v${NODE_VERSION}..."
python3 - <<'PY'
from pathlib import Path

def replace_expected_idempotent(path, old, new, expected=1):
    p = Path(path)
    data = p.read_text()
    new_count = data.count(new)
    old_count = data.count(old)
    if new_count == expected and (old_count == 0 or old in new):
        return "already_patched"
    if old_count != expected:
        raise SystemExit(
            f"PATCH ABORTED: expected {expected} exact matches in {path}, "
            f"found old={old_count}, new={new_count}: {old}"
        )
    p.write_text(data.replace(old, new))
    return "patched"

# 1. V8 host-x64 simulator trap-handler source selection (target ARM64 stays excluded)
v8_results = [
    replace_expected_idempotent(
        "tools/v8_gypfiles/v8.gyp",
        """'((_toolset=="host" and host_arch=="arm64" or _toolset=="target" and target_arch=="arm64") and (OS in "linux mac openharmony")) or ((_toolset=="host" and host_arch=="x64" or _toolset=="target" and target_arch=="x64") and (OS in "linux mac openharmony"))'""",
        """'((_toolset=="host" and host_arch=="arm64" or _toolset=="target" and target_arch=="arm64") and (OS in "linux mac openharmony")) or ((_toolset=="host" and host_arch=="x64" or _toolset=="target" and target_arch=="x64") and (OS in "linux mac openharmony android"))'""",
        1,
    ),
    replace_expected_idempotent(
        "tools/v8_gypfiles/v8.gyp",
        """'((_toolset=="host" and host_arch=="arm64" or _toolset=="target" and target_arch=="arm64") and (OS in "linux mac ios openharmony")) or ((_toolset=="host" and host_arch=="x64" or _toolset=="target" and target_arch=="x64") and (OS in "linux mac openharmony"))'""",
        """'((_toolset=="host" and host_arch=="arm64" or _toolset=="target" and target_arch=="arm64") and (OS in "linux mac ios openharmony")) or ((_toolset=="host" and host_arch=="x64" or _toolset=="target" and target_arch=="x64") and (OS in "linux mac openharmony android"))'""",
        1,
    ),
    replace_expected_idempotent(
        "tools/v8_gypfiles/v8.gyp",
        """'(_toolset=="host" and host_arch=="x64" or _toolset=="target" and target_arch=="x64") and (OS in "linux mac win openharmony")'""",
        """'(_toolset=="host" and host_arch=="x64" or _toolset=="target" and target_arch=="x64") and (OS in "linux mac win openharmony android")'""",
        2,
    ),
]

gyp = Path("tools/v8_gypfiles/v8.gyp").read_text()
assert 'OS in "linux mac openharmony android"' in gyp
assert 'OS in "linux mac win openharmony android"' in gyp
assert 'OS in "linux mac ios openharmony"' in gyp
assert 'OS in "linux mac openharmony"' in gyp
assert gyp.count("handler-outside-simulator.cc") >= 1
print(f"V8 simulator patch: {v8_results}")

# 2. Android zlib CPU feature wrapper (fixes undefined symbol: android_getCpuFeatures)
wrapper = Path("deps/zlib/android-cpu-features.c")
wrapper_src = "#include <cpu-features.c>\n"
if not wrapper.exists() or wrapper.read_text() != wrapper_src:
    wrapper.write_text(wrapper_src)

zlib_anchor = """            ['OS=="mac" or OS=="ios" or OS=="freebsd" or OS=="android"', {
              # Mac, Android and the BSDs don't have fopen64, ftello64, or
              # fseeko64. We use fopen, ftell, and fseek instead on these
              # systems.
              'defines': [
                'USE_FILE32API'
              ],
            }],"""
zlib_replacement = zlib_anchor + """
            ['OS=="android"', {
              'target_conditions': [
                ['_toolset=="target"', {
                  'include_dirs': [ '<(android_ndk_path)/sources/android/cpufeatures' ],
                  'sources': [ '<(ZLIB_ROOT)/android-cpu-features.c' ],
                }],
              ],
            }],"""
zlib_res = replace_expected_idempotent("deps/zlib/zlib.gyp", zlib_anchor, zlib_replacement, 1)
assert "android-cpu-features.c" in Path("deps/zlib/zlib.gyp").read_text()
print(f"zlib Android cpufeatures patch: {zlib_res}")

# 3. Target-only 16 KB page alignment in common.gypi (never leaks into host mksnapshot)
common_anchor = """      ['OS=="android"', {
        'target_conditions': [
          ['_toolset=="target"', {
            'defines': [ '_GLIBCXX_USE_C99_MATH' ],
            'libraries': [ '-llog' ],
          }],"""
common_replacement = """      ['OS=="android"', {
        'target_conditions': [
          ['_toolset=="target"', {
            'defines': [ '_GLIBCXX_USE_C99_MATH' ],
            'libraries': [ '-llog' ],
            'ldflags': [ '-Wl,-z,max-page-size=16384' ],
          }],"""
common_res = replace_expected_idempotent("common.gypi", common_anchor, common_replacement, 1)
assert "-Wl,-z,max-page-size=16384" in Path("common.gypi").read_text()
print(f"common.gypi target 16KB ldflags patch: {common_res}")
PY

# Determine config hash to safely reuse incremental build tree when unchanged
SCRIPT_SHA=$(sha256sum "$SCRIPT_FILE" | awk '{print $1}')
CONFIG_HASH=$(printf '%s|%s|%s|%s|%s|%s\n' \
  "$NODE_VERSION" "$NDK_API" "$ANDROID_NDK_HOME" "$SCRIPT_SHA" "$USE_CCACHE" "--shared --with-intl=small-icu --openssl-no-asm" \
  | sha256sum | awk '{print $1}')
STAMP_FILE="out/.cuyara_config_hash"

NEED_CONFIGURE=1
if [ "$KEEP_BUILD_TREE" = "1" ] && [ -f "$STAMP_FILE" ] && [ -f "out/Makefile" ] && [ "$(cat "$STAMP_FILE")" = "$CONFIG_HASH" ]; then
  NEED_CONFIGURE=0
  log_phase "Build tree & konfigurasi tidak berubah (hash match) — melanjutkan build inkremental."
fi

if [ "$NEED_CONFIGURE" -eq 1 ]; then
  log_phase "Membersihkan build tree & menjalankan ./configure..."
  rm -rf out
  rm -f config.gypi config.mk

  # Use Node.js' documented Android Makefile build path.
  # Ninja currently rejects a duplicate V8 Inspector protocol stamp generated
  # by the Android cross-build graph (obj.host/.../v8_inspector_headers.ninja).
  # Note: --without-snapshot was removed in Node.js 22 and is intentionally omitted.
  ./configure \
    --dest-cpu=arm64 \
    --dest-os=android \
    --cross-compiling \
    --shared \
    --with-intl=small-icu \
    --openssl-no-asm

  mkdir -p out
  printf '%s' "$CONFIG_HASH" > "$STAMP_FILE"
fi

# FAST PRE-FLIGHT GATE: Catch host/target toolset, V8 simulator, or zlib cpufeatures
# mistakes in < 15 seconds instead of after a 1h50m compile!
log_phase "Pre-flight gate: memverifikasi config.gypi & makefile yang dihasilkan..."
python3 - <<'PY'
import ast
import os
import re
from pathlib import Path

cfg = ast.literal_eval(Path("config.gypi").read_text())
vars_map = cfg.get("variables", {})
# Node's configure.py writes Node configure variables to config.gypi. V8-specific
# GYP_DEFINES are intentionally consumed by GYP and are NOT serialized there.
# Therefore v8_target_arch must be validated from the live GYP_DEFINES environment,
# not incorrectly required as a config.gypi key.
expected = {
    "OS": "android",
    "host_arch": "x64",
    "target_arch": "arm64",
    "want_separate_host_toolset": 1,
}
print("config.gypi key vars:", {k: vars_map.get(k) for k in expected})
for k, v in expected.items():
    if vars_map.get(k) != v:
        raise SystemExit(f"PREFLIGHT FAILED: config.gypi variables[{k!r}] = {vars_map.get(k)!r}, expected {v!r}")

gyp_defines = os.environ.get("GYP_DEFINES", "")
if not re.search(r"(^|\\s)v8_target_arch=arm64(\\s|$)", gyp_defines):
    raise SystemExit(f"PREFLIGHT FAILED: GYP_DEFINES does not explicitly select V8 ARM64: {gyp_defines!r}")
print("Verified GYP_DEFINES V8 target: arm64")

out_root = Path("out")
host_v8_mks = sorted(out_root.rglob("*v8_base_without_compiler*.host.mk"))
target_v8_mks = sorted(out_root.rglob("*v8_base_without_compiler*.target.mk"))
if not host_v8_mks or not target_v8_mks:
    raise SystemExit(
        f"PREFLIGHT FAILED: expected v8_base_without_compiler host/target makefiles, "
        f"found host={host_v8_mks}, target={target_v8_mks}"
    )

sim_objs = [
    "handler-inside-posix.o",
    "handler-outside-posix.o",
    "handler-outside-simulator.o",
]
host_mk_text = "\n".join(p.read_text() for p in host_v8_mks)
target_mk_text = "\n".join(p.read_text() for p in target_v8_mks)
for obj in sim_objs:
    if obj not in host_mk_text:
        raise SystemExit(f"PREFLIGHT FAILED: {obj} MISSING from host v8_base_without_compiler makefile ({host_v8_mks})")
    if obj in target_mk_text:
        raise SystemExit(f"PREFLIGHT FAILED: {obj} MUST NOT be in target Android v8_base_without_compiler makefile ({target_v8_mks})")
print("Verified V8 trap-handler host-only simulator objects:", sim_objs)

zlib_target_mks = sorted(out_root.rglob("*zlib*.target.mk"))
zlib_target_mks = [p for p in zlib_target_mks if p.name == "zlib.target.mk" or p.name.endswith("_zlib.target.mk")]
zlib_host_mks = [p for p in sorted(out_root.rglob("*zlib*.host.mk")) if p.name == "zlib.host.mk" or p.name.endswith("_zlib.host.mk")]
target_zlib_text = "\n".join(p.read_text() for p in zlib_target_mks if "deps/zlib" in str(p))
host_zlib_text = "\n".join(p.read_text() for p in zlib_host_mks if "deps/zlib" in str(p))
if "android-cpu-features.o" not in target_zlib_text:
    raise SystemExit(f"PREFLIGHT FAILED: android-cpu-features.o MISSING from target deps/zlib makefile ({zlib_target_mks})")
if "android-cpu-features.o" in host_zlib_text:
    raise SystemExit(f"PREFLIGHT FAILED: android-cpu-features.o leaked into host deps/zlib makefile ({zlib_host_mks})")
print("Verified target-only android-cpu-features.o in deps/zlib makefile.")

out_makefile = (out_root / "Makefile").read_text()
for line in out_makefile.splitlines():
    if line.startswith(("CC.host", "CXX.host", "AR.host", "LINK.host", "CC.target", "CXX.target", "AR.target")):
        print("  out/Makefile:", line)
        if line.startswith("AR.host") and "llvm-ar" in line:
            raise SystemExit(f"PREFLIGHT FAILED: AR.host incorrectly points to NDK llvm-ar: {line}")
print("PREFLIGHT PASSED — safe to launch full Make compilation.")
PY

# Choose safe parallelism bounded by both CPU cores and available RAM (~2 GB/job headroom for V8)
if [ -z "${BUILD_JOBS:-}" ]; then
  CORES=$(nproc)
  AVAIL_MB=$(awk '/MemAvailable:/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 4096)
  RAM_JOBS=$(( AVAIL_MB / 2048 ))
  [ "$RAM_JOBS" -lt 1 ] && RAM_JOBS=1
  BUILD_JOBS="$CORES"
  [ "$RAM_JOBS" -lt "$BUILD_JOBS" ] && BUILD_JOBS="$RAM_JOBS"
fi
log_phase "Menjalankan make -j${BUILD_JOBS}..."
make -j"$BUILD_JOBS"
log_phase "Kompilasi Make selesai."

if command -v ccache >/dev/null 2>&1 && [ "$USE_CCACHE" = "1" ]; then
  ccache -s || true
fi

BUILT_SO=""
for candidate in \
  "out/Release/libnode.so" \
  "out/Release/lib.target/libnode.so" \
  "out/Release/obj.target/libnode.so"; do
  if [ -f "$candidate" ]; then
    BUILT_SO="$candidate"
    break
  fi
done

if [ -z "$BUILT_SO" ] || [ ! -s "$BUILT_SO" ]; then
  echo "ERROR: Build selesai tetapi libnode.so tidak ditemukan di out/Release/." >&2
  exit 1
fi

cp "$BUILT_SO" "$OUT_DIR/libnode.so"
mkdir -p "$OUT_DIR/include/node"
cp -f src/node.h src/node_*.h "$OUT_DIR/include/node/" 2>/dev/null || true
cp -rf deps/v8/include/* "$OUT_DIR/include/" 2>/dev/null || true
cp -rf deps/uv/include/* "$OUT_DIR/include/node/" 2>/dev/null || true

sha256sum "$OUT_DIR/libnode.so" > "$OUT_DIR/libnode.so.sha256"

# Full ELF validation (not just magic bytes)
log_phase "Memvalidasi ELF, arsitektur, PT_LOAD 16 KB, dan simbol dinamis..."
ELF_HEADER=$("$READELF" -h "$OUT_DIR/libnode.so")
ELF_PROG=$("$READELF" -lW "$OUT_DIR/libnode.so")
ELF_DYN=$("$READELF" -d "$OUT_DIR/libnode.so")
NODE_START_SYM=$("$NM" -D "$OUT_DIR/libnode.so" 2>/dev/null | grep -E "node.*Start" | head -n 5 || true)
UNDEF_CRITICAL=$("$NM" -Du "$OUT_DIR/libnode.so" 2>/dev/null | grep -E "v8_internal_simulator_ProbeMemory|RegisterDefaultTrapHandler|TryHandleSignal|android_getCpuFeatures" || true)

echo "$ELF_HEADER" | grep -q "ELF64" || { echo "ERROR: libnode.so bukan ELF64" >&2; exit 1; }
echo "$ELF_HEADER" | grep -q "AArch64" || { echo "ERROR: libnode.so bukan arsitektur AArch64" >&2; exit 1; }
echo "$ELF_HEADER" | grep -q "DYN (Shared object file)" || { echo "ERROR: libnode.so bukan shared library (DYN)" >&2; exit 1; }

if [ -n "$UNDEF_CRITICAL" ]; then
  echo "ERROR: Simbol kritis masih undefined di libnode.so:" >&2
  echo "$UNDEF_CRITICAL" >&2
  exit 1
fi

# Verify the final ELF alignment column for every PT_LOAD segment.
# readelf -lW keeps each LOAD segment on one line; never infer alignment from the next row.
LOAD_ALIGNMENTS=$(printf '%s\n' "$ELF_PROG" | awk '$1 == "LOAD" { print $NF; count++ } END { if (count == 0) exit 1 }') || {
  echo "ERROR: Tidak ada PT_LOAD segment yang dapat divalidasi." >&2
  exit 1
}
while IFS= read -r ALIGN; do
  if [[ ! "$ALIGN" =~ ^0x[[:xdigit:]]+$ ]]; then
    echo "ERROR: Nilai PT_LOAD alignment tidak valid: $ALIGN" >&2
    exit 1
  fi
  if (( ALIGN < 0x4000 )); then
    echo "ERROR: PT_LOAD alignment di bawah 16 KB: $ALIGN" >&2
    exit 1
  fi
  echo "PT_LOAD alignment verified: $ALIGN"
done <<< "$LOAD_ALIGNMENTS"

LIBCXX_STATUS="not_required"
if echo "$ELF_DYN" | grep -q "libc++_shared\.so"; then
  LIBCXX_SRC="$TOOLCHAIN/sysroot/usr/lib/aarch64-linux-android/libc++_shared.so"
  if [ -f "$LIBCXX_SRC" ]; then
    cp -f "$LIBCXX_SRC" "$OUT_DIR/libc++_shared.so"
    sha256sum "$OUT_DIR/libc++_shared.so" > "$OUT_DIR/libc++_shared.so.sha256"
    LIBCXX_STATUS="bundled_from_ndk"
  else
    echo "ERROR: libnode.so membutuhkan libc++_shared.so namun tidak ditemukan di $LIBCXX_SRC" >&2
    exit 1
  fi
fi

SO_SIZE=$(stat -c%s "$OUT_DIR/libnode.so")
SO_SHA=$(awk '{print $1}' "$OUT_DIR/libnode.so.sha256")
TOTAL_ELAPSED=$(( $(date +%s) - SCRIPT_START_TS ))

cat > "$REPORT_FILE" <<EOF
# CUYARA Pro — Native libnode.so Build Report

- **Node.js Version:** v${NODE_VERSION}
- **Tarball SHA-256:** \`${ACTUAL_SHA}\`
- **Target ABI:** \`${ABI}\`
- **Android API Level:** \`${NDK_API}\`
- **NDK Path:** \`${ANDROID_NDK_HOME}\`
- **Build Jobs:** \`${BUILD_JOBS}\`
- **ccache:** \`${USE_CCACHE}\`
- **Total Elapsed:** ${TOTAL_ELAPSED}s
- **Output Size:** ${SO_SIZE} bytes
- **libnode.so SHA-256:** \`${SO_SHA}\`
- **libc++_shared.so:** \`${LIBCXX_STATUS}\`
- **ELF Validation:** ELF64 / AArch64 / DYN — PASS
- **16 KB Page Alignment (PT_LOAD):** >= 0x4000 — PASS
- **Critical Undefined Symbols Check:** PASS (0 missing)

## Dynamic Dependencies (NEEDED)
\`\`\`
$(echo "$ELF_DYN" | grep NEEDED || true)
\`\`\`

## Exported Node::Start Symbols (sample)
\`\`\`
${NODE_START_SYM:-NONE_FOUND}
\`\`\`
EOF

log_phase "=== BUILD & VALIDATION SUCCEEDED: $OUT_DIR/libnode.so ==="
cat "$REPORT_FILE"
