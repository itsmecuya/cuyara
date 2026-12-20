/**
 * CUYARA Pro — JNI Bridge for Embedded Node.js 22 LTS (arm64-v8a)
 * Application ID: com.cuyara.pro | Developer: SURYA ALFARIZKY — @ITSME.CUYA
 *
 * STATUS: SOURCE READY — NOT LINKED (menunggu artifact libnode.so arm64-v8a hasil build NDK r27c).
 *
 * Thread-safety & lifecycle:
 * - State machine atomic (UNINITIALIZED -> INITIALIZED -> STARTING -> RUNNING -> STOPPING -> STOPPED/FATAL).
 * - Entry arguments copied by value before launching Node.js worker thread.
 * - Duplicate init/start guards prevent multiple concurrent Node.js runtimes.
 * - Internal IPC token is never logged and is wiped with volatile writes on release.
 * - Fatal C++ exceptions are caught and forwarded to Kotlin via onNativeError().
 */

#include <jni.h>
#include <android/log.h>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <exception>
#include <mutex>
#include <string>
#include <thread>
#include <unistd.h>
#include <vector>

#include "node.h"

#define LOG_TAG "CuyaraNodeBridge"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO,  LOG_TAG, __VA_ARGS__)
#define LOGW(...) __android_log_print(ANDROID_LOG_WARN,  LOG_TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)

namespace {
  enum class RuntimeState : int {
    UNINITIALIZED = 0,
    INITIALIZED   = 1,
    STARTING      = 2,
    RUNNING       = 3,
    STOPPING      = 4,
    STOPPED       = 5,
    FATAL         = 6,
  };

  const char* stateToString(RuntimeState state) {
    switch (state) {
      case RuntimeState::UNINITIALIZED: return "uninitialized";
      case RuntimeState::INITIALIZED:   return "initialized";
      case RuntimeState::STARTING:      return "starting";
      case RuntimeState::RUNNING:       return "running";
      case RuntimeState::STOPPING:      return "stopping";
      case RuntimeState::STOPPED:       return "stopped";
      case RuntimeState::FATAL:         return "fatal";
      default:                          return "unknown";
    }
  }

  std::mutex g_mutex;
  std::atomic<int> g_state{static_cast<int>(RuntimeState::UNINITIALIZED)};
  std::atomic<bool> g_node_thread_active{false};
  std::thread g_node_thread;

  std::string g_app_dir;
  std::string g_db_dir;
  std::string g_storage_dir;
  std::string g_session_dir;
  std::string g_internal_token;
  std::string g_media_bridge_token;
  int g_media_bridge_port = 0;
  std::string g_entry_script;
  std::string g_host = "127.0.0.1";
  std::string g_last_error;
  int g_port = 3000;

  JavaVM* g_jvm = nullptr;
  jobject g_callback_ref = nullptr;

  void secureZero(std::string& s) {
    if (!s.empty()) {
      volatile char* p = const_cast<volatile char*>(s.data());
      for (size_t i = 0; i < s.size(); ++i) {
        p[i] = '\0';
      }
      s.clear();
    }
  }

  std::string jstringToStd(JNIEnv* env, jstring s) {
    if (!s) return "";
    const char* chars = env->GetStringUTFChars(s, nullptr);
    if (!chars) return "";
    std::string out(chars);
    env->ReleaseStringUTFChars(s, chars);
    return out;
  }

  bool isLoopbackHost(const std::string& host) {
    return host == "127.0.0.1" || host == "localhost" || host == "::1";
  }

  void setLastError(const std::string& err) {
    std::lock_guard<std::mutex> lock(g_mutex);
    g_last_error = err;
  }

  void invokeVoidTwoStrings(const char* methodName, const char* arg1, const char* arg2) {
    JavaVM* vm = nullptr;
    jobject cb = nullptr;
    {
      std::lock_guard<std::mutex> lock(g_mutex);
      vm = g_jvm;
      cb = g_callback_ref;
    }
    if (!vm || !cb) return;

    JNIEnv* env = nullptr;
    bool attached = false;
    jint envRes = vm->GetEnv(reinterpret_cast<void**>(&env), JNI_VERSION_1_6);
    if (envRes == JNI_EDETACHED) {
      if (vm->AttachCurrentThread(&env, nullptr) != JNI_OK || !env) return;
      attached = true;
    } else if (envRes != JNI_OK || !env) {
      return;
    }

    jclass cls = env->GetObjectClass(cb);
    if (cls) {
      jmethodID mid = env->GetMethodID(cls, methodName, "(Ljava/lang/String;Ljava/lang/String;)V");
      if (mid) {
        jstring j1 = env->NewStringUTF(arg1 ? arg1 : "");
        jstring j2 = env->NewStringUTF(arg2 ? arg2 : "");
        env->CallVoidMethod(cb, mid, j1, j2);
        if (env->ExceptionCheck()) {
          env->ExceptionClear();
        }
        if (j1) env->DeleteLocalRef(j1);
        if (j2) env->DeleteLocalRef(j2);
      } else if (env->ExceptionCheck()) {
        env->ExceptionClear();
      }
      env->DeleteLocalRef(cls);
    }

    if (attached) {
      vm->DetachCurrentThread();
    }
  }

  void emitStatus(RuntimeState state, const std::string& detail) {
    g_state.store(static_cast<int>(state));
    invokeVoidTwoStrings("onNativeStatus", stateToString(state), detail.c_str());
  }

  void emitLog(const char* level, const std::string& message) {
    invokeVoidTwoStrings("onNativeLog", level, message.c_str());
  }

  void emitError(const char* code, const std::string& message) {
    setLastError(message);
    invokeVoidTwoStrings("onNativeError", code, message.c_str());
  }

  std::string redactToken(std::string text) {
    std::string tokenCopy;
    std::string mediaTokenCopy;
    {
      std::lock_guard<std::mutex> lock(g_mutex);
      tokenCopy = g_internal_token;
      mediaTokenCopy = g_media_bridge_token;
    }
    auto redactSecret = [&text](const std::string& secret) {
      if (secret.empty()) return;
      size_t pos = 0;
      while ((pos = text.find(secret, pos)) != std::string::npos) {
        text.replace(pos, secret.size(), "[REDACTED]");
        pos += 10;
      }
    };
    redactSecret(tokenCopy);
    redactSecret(mediaTokenCopy);
    secureZero(tokenCopy);
    secureZero(mediaTokenCopy);
    return text;
  }

  std::atomic<bool> g_log_forwarder_active{false};
  int g_log_pipe[2] = {-1, -1};
  int g_orig_stdout = -1;
  int g_orig_stderr = -1;
  std::thread g_log_thread;

  void startLogForwarder() {
    if (g_log_forwarder_active.exchange(true)) return;
    if (pipe(g_log_pipe) != 0) {
      g_log_forwarder_active.store(false);
      return;
    }
    g_orig_stdout = dup(STDOUT_FILENO);
    g_orig_stderr = dup(STDERR_FILENO);
    setvbuf(stdout, nullptr, _IOLBF, 0);
    setvbuf(stderr, nullptr, _IONBF, 0);
    dup2(g_log_pipe[1], STDOUT_FILENO);
    dup2(g_log_pipe[1], STDERR_FILENO);

    int readFd = g_log_pipe[0];
    g_log_thread = std::thread([readFd]() {
      char buf[1024];
      std::string pending;
      ssize_t n;
      while ((n = read(readFd, buf, sizeof(buf))) > 0) {
        pending.append(buf, static_cast<size_t>(n));
        size_t nl;
        while ((nl = pending.find('\n')) != std::string::npos) {
          std::string line = redactToken(pending.substr(0, nl));
          pending.erase(0, nl + 1);
          if (!line.empty()) {
            LOGI("[node] %s", line.c_str());
            emitLog("node", line);
          }
        }
        if (pending.size() > 4096) {
          std::string line = redactToken(pending);
          pending.clear();
          LOGI("[node] %s", line.c_str());
          emitLog("node", line);
        }
      }
      if (!pending.empty()) {
        std::string line = redactToken(pending);
        LOGI("[node] %s", line.c_str());
        emitLog("node", line);
      }
      close(readFd);
    });
  }

  void stopLogForwarder() {
    if (!g_log_forwarder_active.exchange(false)) return;
    fflush(stdout);
    fflush(stderr);
    if (g_orig_stdout >= 0) {
      dup2(g_orig_stdout, STDOUT_FILENO);
      close(g_orig_stdout);
      g_orig_stdout = -1;
    }
    if (g_orig_stderr >= 0) {
      dup2(g_orig_stderr, STDERR_FILENO);
      close(g_orig_stderr);
      g_orig_stderr = -1;
    }
    if (g_log_pipe[1] >= 0) {
      close(g_log_pipe[1]);
      g_log_pipe[1] = -1;
    }
    if (g_log_thread.joinable()) {
      g_log_thread.join();
    }
    g_log_pipe[0] = -1;
  }
} // namespace

extern "C" {

JNIEXPORT jint JNI_OnLoad(JavaVM* vm, void*) {
  std::lock_guard<std::mutex> lock(g_mutex);
  g_jvm = vm;
  return JNI_VERSION_1_6;
}

JNIEXPORT jboolean JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeInit(
    JNIEnv* env,
    jobject thiz,
    jstring appDir,
    jstring dbDir,
    jstring storageDir,
    jstring sessionDir,
    jstring internalToken,
    jint mediaBridgePort,
    jstring mediaBridgeToken) {
  std::lock_guard<std::mutex> lock(g_mutex);

  if (g_node_thread_active.load()) {
    // Allow re-binding callback reference without restarting active runtime
    if (g_callback_ref) env->DeleteGlobalRef(g_callback_ref);
    g_callback_ref = env->NewGlobalRef(thiz);
    LOGI("nativeInit: runtime already active, refreshed callback ref");
    return JNI_TRUE;
  }

  std::string nextApp = jstringToStd(env, appDir);
  std::string nextDb = jstringToStd(env, dbDir);
  std::string nextStorage = jstringToStd(env, storageDir);
  std::string nextSession = jstringToStd(env, sessionDir);
  std::string nextToken = jstringToStd(env, internalToken);
  std::string nextMediaToken = jstringToStd(env, mediaBridgeToken);
  const int nextMediaPort = static_cast<int>(mediaBridgePort);

  if (nextApp.empty() || nextDb.empty() || nextStorage.empty() || nextSession.empty() ||
      nextToken.size() < 16 || nextMediaToken.size() < 32 ||
      nextMediaPort < 1024 || nextMediaPort > 65535) {
    secureZero(nextToken);
    secureZero(nextMediaToken);
    LOGE("nativeInit failed: invalid runtime paths or media bridge credentials");
    g_last_error = "Invalid runtime paths or media bridge credentials";
    return JNI_FALSE;
  }

  if (g_callback_ref) {
    env->DeleteGlobalRef(g_callback_ref);
    g_callback_ref = nullptr;
  }
  g_callback_ref = env->NewGlobalRef(thiz);
  g_app_dir = std::move(nextApp);
  g_db_dir = std::move(nextDb);
  g_storage_dir = std::move(nextStorage);
  g_session_dir = std::move(nextSession);
  secureZero(g_internal_token);
  secureZero(g_media_bridge_token);
  g_internal_token = std::move(nextToken);
  g_media_bridge_token = std::move(nextMediaToken);
  g_media_bridge_port = nextMediaPort;
  g_last_error.clear();

  // Never log g_internal_token.
  g_state.store(static_cast<int>(RuntimeState::INITIALIZED));
  LOGI("nativeInit complete (appDir=%s)", g_app_dir.c_str());
  return JNI_TRUE;
}

JNIEXPORT jint JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeStartBot(
    JNIEnv* env,
    jobject /*thiz*/,
    jstring entryScript,
    jstring host,
    jint port) {
  std::string entryCopy;
  std::string hostCopy;
  std::string portStr;
  std::string appDirCopy;
  std::string dbDirCopy;
  std::string storageDirCopy;
  std::string sessionDirCopy;
  std::string tokenCopy;
  std::string mediaBridgeTokenCopy;
  std::string mediaBridgePortStr;

  {
    std::lock_guard<std::mutex> lock(g_mutex);
    auto current = static_cast<RuntimeState>(g_state.load());
    if (current == RuntimeState::UNINITIALIZED) {
      LOGE("nativeStartBot called before nativeInit");
      g_last_error = "nativeStartBot called before nativeInit";
      return -1;
    }
    if (g_node_thread_active.load()) {
      LOGI("Node.js runtime already active; skipping duplicate start");
      return 0;
    }
    // Reap previous finished thread if joinable
    if (g_node_thread.joinable()) {
      g_node_thread.join();
    }

    entryCopy = jstringToStd(env, entryScript);
    if (entryCopy.empty()) {
      LOGE("nativeStartBot failed: empty entryScript");
      g_last_error = "Empty entryScript path";
      return -2;
    }

    hostCopy = jstringToStd(env, host);
    if (hostCopy.empty() || !isLoopbackHost(hostCopy)) {
      LOGW("Enforcing loopback host 127.0.0.1 for embedded Android server");
      hostCopy = "127.0.0.1";
    }

    int safePort = (port >= 1024 && port <= 65535) ? static_cast<int>(port) : 3000;
    g_entry_script = entryCopy;
    g_host = hostCopy;
    g_port = safePort;
    portStr = std::to_string(safePort);

    appDirCopy = g_app_dir;
    dbDirCopy = g_db_dir;
    storageDirCopy = g_storage_dir;
    sessionDirCopy = g_session_dir;
    tokenCopy = g_internal_token;
    mediaBridgeTokenCopy = g_media_bridge_token;
    mediaBridgePortStr = std::to_string(g_media_bridge_port);

    g_node_thread_active.store(true);
    g_state.store(static_cast<int>(RuntimeState::STARTING));
  }

  setenv("CUYARA_APP_DIR", appDirCopy.c_str(), 1);
  setenv("CUYARA_DB_DIR", dbDirCopy.c_str(), 1);
  setenv("CUYARA_STORAGE_DIR", storageDirCopy.c_str(), 1);
  setenv("CUYARA_SESSION_DIR", sessionDirCopy.c_str(), 1);
  setenv("CUYARA_HOST", hostCopy.c_str(), 1);
  setenv("PORT", portStr.c_str(), 1);
  setenv("CUYARA_INTERNAL_TOKEN", tokenCopy.c_str(), 1);
  setenv("CUYARA_MEDIA_BRIDGE_PORT", mediaBridgePortStr.c_str(), 1);
  setenv("CUYARA_MEDIA_BRIDGE_TOKEN", mediaBridgeTokenCopy.c_str(), 1);
  setenv("NODE_ENV", "production", 0);
  // Native Android media backends are exposed through the authenticated
  // loopback bridge; never force-disable Sharp/Canvas/FFmpeg globally.
  secureZero(tokenCopy);
  secureZero(mediaBridgeTokenCopy);

  try {
    g_node_thread = std::thread([entryCopy, appDirCopy]() {
      startLogForwarder();
      if (!appDirCopy.empty() && chdir(appDirCopy.c_str()) != 0) {
        emitLog("warn", "Failed to chdir into appDir; continuing with explicit CUYARA_* paths");
      }
      emitLog("info", "Starting embedded Node.js runtime thread");
      emitStatus(RuntimeState::RUNNING, "Embedded Node.js runtime started");
      int exitCode = -1;
      try {
        // libuv (uv_setup_args) mengasumsikan string argv berurutan di memori,
        // jadi argumen disalin ke satu buffer kontigu (praktik standar embedder Node).
        const std::string arg0 = "node";
        std::vector<char> argBuf;
        argBuf.reserve(arg0.size() + entryCopy.size() + 2);
        argBuf.insert(argBuf.end(), arg0.begin(), arg0.end());
        argBuf.push_back('\0');
        const size_t entryOffset = argBuf.size();
        argBuf.insert(argBuf.end(), entryCopy.begin(), entryCopy.end());
        argBuf.push_back('\0');
        char* argv[] = {argBuf.data(), argBuf.data() + entryOffset, nullptr};
        exitCode = node::Start(2, argv);
      } catch (const std::exception& ex) {
        emitError("NODE_CPP_EXCEPTION", redactToken(ex.what()));
        exitCode = -99;
      } catch (...) {
        emitError("NODE_UNKNOWN_EXCEPTION", "Unknown native exception inside Node.js thread");
        exitCode = -100;
      }

      stopLogForwarder();
      g_node_thread_active.store(false);
      std::string msg = "exit_code=" + std::to_string(exitCode);
      if (exitCode == 0) {
        emitLog("info", "Embedded Node.js runtime exited cleanly");
        emitStatus(RuntimeState::STOPPED, msg);
      } else {
        emitError("NODE_EXIT_NONZERO", msg);
        emitStatus(RuntimeState::FATAL, msg);
      }
    });
  } catch (const std::exception& ex) {
    stopLogForwarder();
    g_node_thread_active.store(false);
    emitError("THREAD_SPAWN_FAILED", redactToken(ex.what()));
    emitStatus(RuntimeState::FATAL, redactToken(ex.what()));
    return -3;
  }

  return 0;
}

JNIEXPORT jboolean JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeStopBot(JNIEnv*, jobject) {
  // Graceful stop is initiated by Kotlin CuyaraRuntimeManager via authenticated
  // POST http://127.0.0.1:<port>/api/bot/stop so LowDB & Baileys flush cleanly.
  if (!g_node_thread_active.load()) {
    emitStatus(RuntimeState::STOPPED, "Runtime not active");
    return JNI_TRUE;
  }
  emitStatus(RuntimeState::STOPPING, "Graceful stop requested via authenticated localhost IPC");
  return JNI_TRUE;
}

JNIEXPORT jboolean JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeRestartBot(JNIEnv*, jobject) {
  // Graceful restart is coordinated by Kotlin CuyaraRuntimeManager over localhost IPC.
  emitLog("info", "Restart requested via native bridge");
  return JNI_TRUE;
}

JNIEXPORT jboolean JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeSendArgs(JNIEnv* env, jobject, jstring argsJson) {
  std::string payload = jstringToStd(env, argsJson);
  if (payload.empty() || payload.size() > 65536) {
    return JNI_FALSE;
  }
  // Future Phase 3 control-channel payload validation hook (never executes shell commands).
  emitLog("debug", "Received structured args payload (" + std::to_string(payload.size()) + " bytes)");
  return JNI_TRUE;
}

JNIEXPORT jstring JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeGetState(JNIEnv* env, jobject) {
  auto s = static_cast<RuntimeState>(g_state.load());
  return env->NewStringUTF(stateToString(s));
}

JNIEXPORT jboolean JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeIsRunning(JNIEnv*, jobject) {
  return g_node_thread_active.load() ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jstring JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeGetLastError(JNIEnv* env, jobject) {
  std::lock_guard<std::mutex> lock(g_mutex);
  return env->NewStringUTF(g_last_error.c_str());
}

JNIEXPORT void JNICALL
Java_com_cuyara_pro_CuyaraNodeBridge_nativeRelease(JNIEnv* env, jobject) {
  std::thread threadToJoin;
  bool shouldDetach = false;

  {
    std::lock_guard<std::mutex> lock(g_mutex);
    if (g_node_thread.joinable()) {
      if (g_node_thread_active.load()) {
        shouldDetach = true;
        g_node_thread.detach();
      } else {
        threadToJoin = std::move(g_node_thread);
      }
    }
    secureZero(g_internal_token);
    secureZero(g_media_bridge_token);
    g_media_bridge_port = 0;
    unsetenv("CUYARA_INTERNAL_TOKEN");
    unsetenv("CUYARA_MEDIA_BRIDGE_PORT");
    unsetenv("CUYARA_MEDIA_BRIDGE_TOKEN");
    if (g_callback_ref) {
      env->DeleteGlobalRef(g_callback_ref);
      g_callback_ref = nullptr;
    }
    if (!g_node_thread_active.load()) {
      g_state.store(static_cast<int>(RuntimeState::UNINITIALIZED));
    }
  }

  if (threadToJoin.joinable()) {
    threadToJoin.join();
  }
  if (shouldDetach) {
    LOGW("nativeRelease: active Node thread detached; call graceful stop first");
  }
}

} // extern "C"
