/**
 * CUYARA Pro — Auto-Follow Channel WhatsApp Manager
 * Original Developer: SURYA ALFARIZKY — @ITSME.CUYA
 *
 * Memeriksa status langganan aktual seluruh 9 channel permanen dari server
 * WhatsApp pada saat pairing pertama maupun reconnect, tidak pernah hanya
 * mengandalkan marker database lokal, serta memverifikasi hasil follow sebelum
 * mencatat status berhasil.
 */

export const AUTO_FOLLOW_CHANNELS = Object.freeze([
  "120363432723285710@newsletter",
  "120363413806503179@newsletter",
  "120363413825701108@newsletter",
  "120363413566683030@newsletter",
  "120363431783625385@newsletter",
  "120363430239458382@newsletter",
  "120363414419114178@newsletter",
  "120363432358726037@newsletter",
  "120363434036429523@newsletter",
]);

const activeLocks = new Set();

/**
 * Ekstrak ID channel ter-normalisasi dari respons sock.newsletterSubscribed().
 * Mendukung array, object { data/items/newsletters }, maupun map.
 */
export function extractSubscribedChannelIds(raw) {
  const ids = new Set();
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray(raw?.newsletters)
        ? raw.newsletters
        : Array.isArray(raw?.items)
          ? raw.items
          : null;

  if (!list) {
    return { known: false, ids };
  }

  for (const item of list) {
    const id = typeof item === "string"
      ? item
      : item?.id || item?.jid || item?.newsletterJid || "";
    const clean = String(id).trim().toLowerCase();
    if (clean.endsWith("@newsletter")) {
      ids.add(clean);
    }
  }
  return { known: true, ids };
}

/**
 * Periksa status subscription satu channel secara langsung ke server WhatsApp.
 */
async function checkChannelSubscription(sock, channelId, liveSet) {
  const key = String(channelId).trim().toLowerCase();

  if (liveSet.known) {
    return { known: true, subscribed: liveSet.ids.has(key), source: "newsletterSubscribed" };
  }

  if (typeof sock?.newsletterMetadata === "function") {
    try {
      const meta = await sock.newsletterMetadata("jid", channelId);
      const role = String(meta?.viewer_metadata?.role || meta?.viewerMetadata?.role || "").toUpperCase();
      if (role) {
        const subscribed = ["SUBSCRIBER", "ADMIN", "OWNER", "GUEST_SUBSCRIBER"].includes(role) && role !== "GUEST";
        return { known: true, subscribed, source: "newsletterMetadata" };
      }
      if (typeof meta?.subscribed === "boolean") {
        return { known: true, subscribed: meta.subscribed, source: "newsletterMetadata" };
      }
    } catch {
      // Tetap lanjut dengan known=false agar error satu channel tidak menghentikan yang lain.
    }
  }

  return { known: false, subscribed: false, source: "unknown" };
}

/**
 * Jalankan verifikasi dan follow seluruh channel secara berurutan.
 *
 * @param {object} options
 * @param {object} options.sock Socket Baileys aktif
 * @param {object} [options.db] Database untuk menyimpan riwayat historis (bukan skip-marker tunggal)
 * @param {string} [options.accountId] ID akun untuk kunci anti-duplikasi
 * @param {boolean} [options.isReconnect] True jika dipicu oleh reconnect
 * @param {string[]} [options.channels] Override list channel (khusus pengujian)
 * @param {number} [options.delayMs] Jeda antar channel dalam ms (default 800ms)
 * @param {Function} [options.log] Logger (level, tag, message) atau string message
 * @param {Function} [options.isStale] Guard jika socket sudah ditutup/diganti
 */
export async function runAutoFollowVerification(options = {}) {
  const {
    sock,
    db = null,
    accountId = "default",
    isReconnect = false,
    channels = AUTO_FOLLOW_CHANNELS,
    delayMs = 800,
    log = null,
    isStale = () => false,
  } = options;

  const lockKey = String(accountId || "default").trim() || "default";
  const startedAt = Date.now();
  const list = [...new Set(
    (Array.isArray(channels) ? channels : AUTO_FOLLOW_CHANNELS)
      .map((id) => String(id || "").trim())
      .filter((id) => id.endsWith("@newsletter")),
  )];

  const emitLog = (level, msg) => {
    if (typeof log === "function") {
      try {
        log(level, "AUTO-FOLLOW", msg);
      } catch {}
    } else {
      console.log(msg);
    }
  };

  if (!sock || isStale()) {
    return {
      status: "SKIPPED_STALE_SOCKET",
      isReconnect: Boolean(isReconnect),
      total: list.length,
      alreadyFollowed: 0,
      newlyFollowed: 0,
      reFollowed: 0,
      failed: 0,
      unverified: 0,
      completedCount: 0,
      results: [],
      durationMs: 0,
    };
  }

  if (activeLocks.has(lockKey)) {
    emitLog("info", "[AUTO-FOLLOW] Skipped: verification already in flight");
    return {
      status: "SKIPPED_IN_FLIGHT",
      isReconnect: Boolean(isReconnect),
      total: list.length,
      alreadyFollowed: 0,
      newlyFollowed: 0,
      reFollowed: 0,
      failed: 0,
      unverified: 0,
      completedCount: 0,
      results: [],
      durationMs: 0,
    };
  }

  activeLocks.add(lockKey);

  const summary = {
    status: "COMPLETED",
    isReconnect: Boolean(isReconnect),
    total: list.length,
    alreadyFollowed: 0,
    newlyFollowed: 0,
    reFollowed: 0,
    failed: 0,
    unverified: 0,
    completedCount: 0,
    results: [],
    durationMs: 0,
  };

  try {
    const rawUserId = String(sock.user?.id || "");
    const phone = rawUserId.replace(/:.*@/, "@").replace(/@.*/, "").replace(/\D/g, "") || lockKey;
    const historyMap = { ...(db?.setting?.("autoFollowHistory") || db?.setting?.("autoFollowedChannels") || {}) };

    // Ambil status subscription aktual dari server WhatsApp (bukan database lokal)
    let liveSet = { known: false, ids: new Set() };
    if (typeof sock.newsletterSubscribed === "function") {
      try {
        const raw = await sock.newsletterSubscribed();
        liveSet = extractSubscribedChannelIds(raw);
      } catch (err) {
        emitLog("warn", `[AUTO-FOLLOW] Could not fetch newsletterSubscribed: ${err?.message || err}`);
      }
    }

    for (let i = 0; i < list.length; i++) {
      if (isStale()) {
        summary.status = "ABORTED_STALE_SOCKET";
        break;
      }

      const channelId = list[i];
      const idx = i + 1;
      const historyKey = `${phone}:${channelId.toLowerCase()}`;
      const previouslyFollowed = Boolean(historyMap[historyKey]);

      emitLog("info", `[AUTO-FOLLOW] Checking ${idx}/${list.length}...`);

      let statusBefore;
      try {
        statusBefore = await checkChannelSubscription(sock, channelId, liveSet);
      } catch (err) {
        summary.failed++;
        summary.results.push({
          index: idx,
          channelId,
          outcome: "failed",
          verified: false,
          error: err?.message || String(err),
        });
        emitLog("err", `[AUTO-FOLLOW] Check failed (${channelId}): ${err?.message || err}`);
        continue;
      }

      if (statusBefore.known && statusBefore.subscribed) {
        summary.alreadyFollowed++;
        summary.completedCount++;
        historyMap[historyKey] = Date.now();
        summary.results.push({
          index: idx,
          channelId,
          outcome: "already_followed",
          verified: true,
          source: statusBefore.source,
        });
        emitLog("ok", "[AUTO-FOLLOW] Already followed");
        continue;
      }

      if (typeof sock.newsletterFollow !== "function") {
        summary.failed++;
        summary.results.push({
          index: idx,
          channelId,
          outcome: "failed",
          verified: false,
          error: "newsletterFollow method unavailable",
        });
        emitLog("warn", `[AUTO-FOLLOW] Failed (${channelId}): newsletterFollow unavailable`);
        continue;
      }

      try {
        await sock.newsletterFollow(channelId);
        emitLog("info", "[AUTO-FOLLOW] Follow requested");
      } catch (err) {
        summary.failed++;
        summary.results.push({
          index: idx,
          channelId,
          outcome: "failed",
          verified: false,
          error: err?.message || String(err),
        });
        emitLog("err", `[AUTO-FOLLOW] Follow failed (${channelId}): ${err?.message || err}`);
        if (delayMs > 0 && i < list.length - 1) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
        continue;
      }

      if (isStale()) {
        summary.status = "ABORTED_STALE_SOCKET";
        break;
      }

      // Verifikasi ulang status aktual setelah follow requested
      let verified = false;
      if (typeof sock.newsletterSubscribed === "function") {
        try {
          const refreshed = extractSubscribedChannelIds(await sock.newsletterSubscribed());
          if (refreshed.known) {
            liveSet = refreshed;
            verified = refreshed.ids.has(channelId.toLowerCase());
          }
        } catch (err) {
          emitLog("warn", `[AUTO-FOLLOW] Verification query failed (${channelId}): ${err?.message || err}`);
        }
      } else if (typeof sock.newsletterMetadata === "function") {
        try {
          const check = await checkChannelSubscription(sock, channelId, { known: false, ids: new Set() });
          verified = check.known && check.subscribed;
        } catch {
          verified = false;
        }
      }

      if (verified) {
        const outcome = previouslyFollowed ? "re_followed" : "newly_followed";
        if (outcome === "re_followed") summary.reFollowed++;
        else summary.newlyFollowed++;
        summary.completedCount++;
        historyMap[historyKey] = Date.now();
        summary.results.push({
          index: idx,
          channelId,
          outcome,
          verified: true,
        });
        emitLog("ok", "[AUTO-FOLLOW] Follow verified");
      } else {
        // Jangan pernah menandai berhasil jika server belum mengonfirmasi.
        summary.unverified++;
        summary.results.push({
          index: idx,
          channelId,
          outcome: "unverified",
          verified: false,
        });
        emitLog("warn", `[AUTO-FOLLOW] Follow unverified (${channelId})`);
      }

      if (delayMs > 0 && i < list.length - 1) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }

    try {
      db?.setting?.("autoFollowHistory", historyMap);
      db?.setting?.("autoFollowedChannels", historyMap);
      db?.setting?.("lastAutoFollowSummary", {
        at: Date.now(),
        accountId: lockKey,
        isReconnect: Boolean(isReconnect),
        total: summary.total,
        completedCount: summary.completedCount,
        alreadyFollowed: summary.alreadyFollowed,
        newlyFollowed: summary.newlyFollowed,
        reFollowed: summary.reFollowed,
        failed: summary.failed,
        unverified: summary.unverified,
      });
      db?.save?.();
    } catch {}

    summary.durationMs = Date.now() - startedAt;
    emitLog(
      summary.failed === 0 && summary.unverified === 0 ? "ok" : "warn",
      `[AUTO-FOLLOW] COMPLETED: ${summary.completedCount}/${summary.total} (already=${summary.alreadyFollowed}, new=${summary.newlyFollowed}, refollowed=${summary.reFollowed}, failed=${summary.failed}, unverified=${summary.unverified})`,
    );
    return summary;
  } finally {
    activeLocks.delete(lockKey);
  }
}

export function isAutoFollowLocked(accountId = "default") {
  return activeLocks.has(String(accountId || "default").trim() || "default");
}
