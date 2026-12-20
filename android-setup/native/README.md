# CUYARA Pro — Phase 2B Native Build Kit (`libnode.so` arm64-v8a)

**STATUS: NOT BUILT**  
Tidak ada binary `libnode.so` atau `libcuyara_node_bridge.so` yang dibundel di repository ini.

## Isi Direktori
- `CMakeLists.txt` — Konfigurasi CMake NDK dengan **16 KB page alignment** (`-Wl,-z,max-page-size=16384`) dan pemeriksaan ketat keberadaan `prebuilt/arm64-v8a/libnode.so`.
- `cuyara_node_bridge.cpp` — Source JNI C++ bridge (`nativeInit`, `nativeStartBot`, `nativeStopBot`, `nativeRestartBot`, `nativeSendArgs`, `nativeRelease`) tanpa pernah mencatat token IPC ke log.
- `CuyaraNodeBridge.kt.template` — Interface Kotlin dengan `SecureRandom` per-boot 256-bit IPC token dan penanganan `UnsatisfiedLinkError` yang jujur.
- `build-libnode-arm64.sh` — Script build reproducible Node.js 22 LTS `arm64-v8a` dengan verifikasi `SHASUMS256.txt` resmi dari `nodejs.org`.

## Toolchain yang Dibutuhkan (di host Linux x86_64)
- Android NDK **r27+** (disarankan `r27c`) diset pada `ANDROID_NDK_HOME`
- CMake **>= 3.22.1**
- Java **17** (Temurin)
- Android SDK API **35/36**, Build Tools terbaru, `minSdk 26`
- Python 3, `curl`, `tar`, `make`, `sha256sum`
- Ruang disk kosong ~20 GB untuk build source Node.js 22

## Perintah Build (ketika toolchain tersedia)
```bash
chmod +x android-setup/native/build-libnode-arm64.sh
export ANDROID_NDK_HOME=/path/to/android-ndk-r27c
./android-setup/native/build-libnode-arm64.sh
```

## Lisensi Upstream
Node.js didistribusikan di bawah lisensi MIT (sertakan notice lisensi saat mendistribusikan `libnode.so`).
