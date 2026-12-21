/**
 * CUYARA Pro — authenticated Android native media bridge client.
 *
 * Calls the Kotlin Bitmap/Canvas renderer and FFmpegKitNext async runner over
 * an ephemeral 127.0.0.1 HTTP endpoint. Credentials are injected by JNI into
 * the embedded Node process and are never stored in the JS bundle.
 */

const LOOPBACK = "127.0.0.1";

function getEndpoint() {
  const port = Number.parseInt(process.env.CUYARA_MEDIA_BRIDGE_PORT || "", 10);
  const token = String(process.env.CUYARA_MEDIA_BRIDGE_TOKEN || "");
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || token.length < 32) {
    return null;
  }
  return { baseUrl: `http://${LOOPBACK}:${port}`, token };
}

async function request(path, body, { method = "POST", timeoutMs = 15000 } = {}) {
  const endpoint = getEndpoint();
  if (!endpoint) {
    const error = new Error("Android Native Media Bridge belum tersedia pada runtime ini.");
    error.code = "CUYARA_MEDIA_BRIDGE_UNAVAILABLE";
    throw error;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${endpoint.baseUrl}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "x-cuyara-media-token": endpoint.token,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.ok === false) {
      const error = new Error(payload.error || `Native media bridge HTTP ${response.status}`);
      error.code = "CUYARA_MEDIA_BRIDGE_ERROR";
      error.status = response.status;
      throw error;
    }
    return payload;
  } finally {
    clearTimeout(timer);
  }
}

export function isNativeMediaBridgeConfigured() {
  return Boolean(getEndpoint());
}

export async function getNativeMediaCapabilities() {
  return request("/health", undefined, { method: "GET", timeoutMs: 3000 });
}

/**
 * Render a PNG through Android Bitmap + Canvas.
 * Returns a private app-cache file path, not a fake or placeholder image.
 */
export async function renderNativeStickerCanvas({
  width,
  height,
  text = "",
  backgroundColor = 0,
  textColor = -1,
  fontSizePx = 48,
  sourceImagePath = "",
} = {}) {
  const result = await request("/canvas/render", {
    width,
    height,
    text,
    backgroundColor,
    textColor,
    fontSizePx,
    sourceImagePath,
  });
  return result.path;
}

/**
 * Render a declarative multi-layer scene with Android's native Canvas.
 * Supported layer types: text, image, rect, roundrect, circle, and line.\n * Text uses pixel coordinates; image paths are checked again by native code.
 * Image paths are validated again by Kotlin against app-private storage.
 */
export async function renderNativeCanvasScene({
  width,
  height,
  backgroundColor = 0,
  layers,
} = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      width < 1 || width > 4096 || height < 1 || height > 4096 ||
      width * height > 16_777_216) {
    throw new TypeError("Dimensi scene Canvas tidak valid.");
  }
  if (!Array.isArray(layers) || layers.length < 1 || layers.length > 200) {
    throw new TypeError("Scene harus memiliki 1 sampai 200 layer.");
  }
  const allowed = new Set(["text", "image", "rect", "roundrect", "circle", "line"]);
  for (const [index, layer] of layers.entries()) {
    if (!layer || typeof layer !== "object" || Array.isArray(layer) || !allowed.has(String(layer.type || "").toLowerCase())) {
      throw new TypeError(`Jenis layer Canvas ke-${index} tidak valid.`);
    }
    if (layer.type === "image" && (typeof layer.path !== "string" || !layer.path.trim())) {
      throw new TypeError(`Image layer ke-${index} harus memiliki path.`);
    }
    if (layer.type === "text" && String(layer.text || "").length > 4000) {
      throw new TypeError(`Teks layer ke-${index} terlalu panjang.`);
    }
  }
  const body = { width, height, backgroundColor, layers };
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > 5 * 1024 * 1024) {
    throw new TypeError("Payload scene Canvas melebihi 5 MB.");
  }
  const result = await request("/canvas/scene", body, { timeoutMs: 60000 });
  return result.path;
}

/**
 * Render a PDF page with Android PdfRenderer. sourcePath must point to a file
 * in the app-private files/cache directory. Returns a private JPEG path plus
 * document/page dimensions.
 */
export async function renderNativePdfPage({
  pdfBytes,
  pageIndex,
  maxWidth = 1440,
  maxHeight = 1800,
} = {}) {
  if (!Buffer.isBuffer(pdfBytes) || pdfBytes.length === 0 || pdfBytes.length > 20 * 1024 * 1024) {
    throw new TypeError("Data PDF harus berupa Buffer valid maksimal 20 MB.");
  }
  if (!Number.isInteger(pageIndex) || pageIndex < 0) {
    throw new TypeError("Indeks halaman PDF tidak valid.");
  }
  return request("/pdf/render", {
    pdfBase64: pdfBytes.toString("base64"),
    pageIndex,
    maxWidth,
    maxHeight,
  }, { timeoutMs: 60000 });
}

/**
 * Execute FFmpegKitNext asynchronously and wait for the native session result.
 * Arguments are sent as an array so no shell command is ever invoked.
 */
export async function executeNativeFfmpeg(argumentsList, { timeoutMs = 10 * 60 * 1000, pollIntervalMs = 300 } = {}) {
  if (!Array.isArray(argumentsList) || argumentsList.length === 0) {
    throw new TypeError("FFmpeg arguments harus berupa array yang tidak kosong.");
  }
  const started = await request("/ffmpeg/exec", { arguments: argumentsList });
  const sessionId = Number(started.sessionId);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    throw new Error("FFmpegKitNext tidak mengembalikan session ID yang valid.");
  }

  const deadline = Date.now() + Math.max(1000, timeoutMs);
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, Math.max(100, pollIntervalMs)));
    const status = await request(
      `/ffmpeg/job?id=${encodeURIComponent(String(sessionId))}`,
      undefined,
      { method: "GET", timeoutMs: 5000 },
    );
    if (status.status === "success") return status;
    if (status.status === "failed" || status.status === "cancelled") {
      const diagnostic = [status.error, status.output]
        .filter((value) => typeof value === "string" && value.trim())
        .join("\n")
        .slice(-6000);
      const returnCode = status.returnCode == null ? "unknown" : String(status.returnCode);
      const error = new Error(
        `FFmpegKitNext session ${status.status} (return code: ${returnCode})${diagnostic ? `\n${diagnostic}` : ""}`,
      );
      error.code = "CUYARA_FFMPEG_SESSION_FAILED";
      error.session = status;
      throw error;
    }
  }

  await request("/ffmpeg/cancel", { sessionId }, { timeoutMs: 5000 }).catch(() => {});
  const error = new Error(`FFmpegKitNext session ${sessionId} melewati batas waktu.`);
  error.code = "CUYARA_FFMPEG_TIMEOUT";
  error.sessionId = sessionId;
  throw error;
}
