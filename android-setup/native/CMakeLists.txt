# CUYARA Pro — Native Android Node.js 22 LTS ARM64 Build Kit (Phase 2B)
# Requires Android NDK r27c+ (27.2.12479018), CMake >= 3.22.1, and real prebuilt libnode.so (arm64-v8a)
# STATUS: BUILD KIT READY — no fake/placeholder libnode.so is bundled in this repository.

cmake_minimum_required(VERSION 3.22.1)
project(cuyara_node_bridge LANGUAGES CXX)

# C++20: header Node 24 / V8 13.6 (prebuilt nodejs-mobile) tidak lagi aman dikompilasi dengan C++17.
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Enforce 16 KB memory page alignment required by Android 15+ / Google Play (arm64-v8a)
add_link_options(-Wl,-z,max-page-size=16384)

set(LIBNODE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/prebuilt/${ANDROID_ABI}")
set(LIBNODE_SO "${LIBNODE_DIR}/libnode.so")
set(LIBNODE_INCLUDE "${LIBNODE_DIR}/include/node")
set(V8_INCLUDE "${LIBNODE_DIR}/include")

if(NOT EXISTS "${LIBNODE_SO}")
  message(FATAL_ERROR
    "CUYARA Pro Phase 2B: libnode.so untuk ABI '${ANDROID_ABI}' belum ditemukan di ${LIBNODE_SO}. "
    "Jalankan .github/workflows/build-node-android-arm64.yml atau android-setup/native/build-libnode-arm64.sh "
    "dengan Android NDK r27c terlebih dahulu. JANGAN membuat file libnode.so palsu/placeholder."
  )
endif()

add_library(node_runtime SHARED IMPORTED)
set_target_properties(node_runtime PROPERTIES
  IMPORTED_LOCATION "${LIBNODE_SO}"
)

add_library(cuyara_node_bridge SHARED
  cuyara_node_bridge.cpp
)

target_compile_options(cuyara_node_bridge PRIVATE
  -Wall
  -Wextra
  -fvisibility=hidden
  -O2
)

target_include_directories(cuyara_node_bridge PRIVATE
  "${LIBNODE_INCLUDE}"
  "${V8_INCLUDE}"
)

find_library(log-lib log)

target_link_libraries(cuyara_node_bridge
  node_runtime
  ${log-lib}
)
