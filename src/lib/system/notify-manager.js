/**
 * CUYARA Pro — Runtime Notification & Device Telemetry Manager
 * Original Developer: SURYA ALFARIZKY — @ITSME.CUYA
 *
 * Mengelola notifikasi lokal/runtime dan peringatan WhatsApp ke owner
 * dengan cooldown & rate limit agar tidak spam, serta melaporkan status
 * pengiriman secara jujur.
 */

import { normalizePhoneNumber } from "../core/roles.js";

export const DEFAULT_COOLDOWNS_MS = Object.freeze({
  disconnect: 2 * 60 * 1000,
  reconnect_restored: 60 * 1000,
  battery_low: 15 * 60 * 1000,
  thermal_high: 10 * 60 * 1000,
});

export function createNotificationManager({
  onLocalNotify = null,
  onLog = null,
  now = () => Date.now(),
  cooldowns = DEFAULT_COOLDOWNS_MS,
  lowBatteryThreshold = 20,
  highTempThresholdC = 42,
} = {}) {
  const lastSentAt = new Map();
  let lastDeviceStatus = {
    batteryPercent: null,
    isCharging: null,
    temperatureC: null,
    temperatureSupported: false,
    networkType: "unknown",
    updatedAt: null,
  };

  function emitLog(level, msg) {
    if (typeof onLog === "function") {
      try {
        onLog(level, "NOTIFY", msg);
      } catch {}
    }
  }

  function isRateLimited(eventKey) {
    const cd = cooldowns[eventKey] ?? 60 * 1000;
    const prev = lastSentAt.get(eventKey) || 0;
    return now() - prev < cd;
  }

  function markSent(eventKey) {
    lastSentAt.set(eventKey, now());
  }

  function formatNotification(eventKey, detail = {}) {
    switch (eventKey) {
      case "disconnect":
        return {
          title: "CUYARA Pro",
          body: detail.reason
            ? `WhatsApp disconnected (${detail.reason}).\nAttempting automatic reconnection...`
            : "WhatsApp disconnected.\nAttempting automatic reconnection...",
        };
      case "reconnect_restored":
        return {
          title: "CUYARA Pro",
          body: "WhatsApp connection restored.\nBot is running normally.",
        };
      case "battery_low":
        return {
          title: "CUYARA Pro",
          body: `Warning: Device battery is low (${detail.batteryPercent ?? "?"}%).`,
        };
      case "thermal_high":
        return {
          title: "CUYARA Pro",
          body: `Warning: Device temperature is high (${detail.temperatureC ?? "?"}°C).`,
        };
      default:
        return {
          title: "CUYARA Pro",
          body: String(detail.message || eventKey),
        };
    }
  }

  async function dispatchNotification(eventKey, { sock = null, ownerNumber = "", connected = false, detail = {} } = {}) {
    if (isRateLimited(eventKey)) {
      emitLog("info", `Suppressed duplicate alert (${eventKey}) due to cooldown.`);
      return { ok: false, skipped: true, reason: "rate_limited", localDelivered: false, whatsappDelivered: false };
    }

    const msg = formatNotification(eventKey, detail);
    markSent(eventKey);

    let localDelivered = false;
    if (typeof onLocalNotify === "function") {
      try {
        await onLocalNotify({ eventKey, title: msg.title, body: msg.body, detail, ts: now() });
        localDelivered = true;
      } catch (err) {
        emitLog("warn", `Local notification failed (${eventKey}): ${err?.message || err}`);
      }
    }

    let whatsappDelivered = false;
    let whatsappStatus = "skipped_no_owner";
    const ownerNorm = normalizePhoneNumber(ownerNumber);

    if (ownerNorm) {
      if (!connected || !sock || typeof sock.sendMessage !== "function") {
        whatsappStatus = "skipped_disconnected";
        emitLog("warn", `Owner alert (${eventKey}) not sent via WhatsApp: connection unavailable.`);
      } else {
        try {
          await sock.sendMessage(`${ownerNorm}@s.whatsapp.net`, {
            text: `*${msg.title}*\n${msg.body}`,
          });
          whatsappDelivered = true;
          whatsappStatus = "sent";
          emitLog("ok", `Owner alert (${eventKey}) delivered to +${ownerNorm}.`);
        } catch (err) {
          whatsappStatus = "send_failed";
          emitLog("err", `Owner alert (${eventKey}) failed to +${ownerNorm}: ${err?.message || err}`);
        }
      }
    }

    return {
      ok: localDelivered || whatsappDelivered,
      skipped: false,
      eventKey,
      message: msg,
      localDelivered,
      whatsappDelivered,
      whatsappStatus,
    };
  }

  async function updateDeviceTelemetry(payload = {}, ctx = {}) {
    const pct = Number(payload.batteryPercent);
    const hasTemp = payload.temperatureSupported === true && Number.isFinite(Number(payload.temperatureC));

    lastDeviceStatus = {
      batteryPercent: Number.isFinite(pct) ? Math.max(0, Math.min(100, Math.round(pct))) : lastDeviceStatus.batteryPercent,
      isCharging: typeof payload.isCharging === "boolean" ? payload.isCharging : lastDeviceStatus.isCharging,
      temperatureC: hasTemp ? Number(Number(payload.temperatureC).toFixed(1)) : null,
      temperatureSupported: hasTemp,
      networkType: String(payload.networkType || lastDeviceStatus.networkType || "unknown").slice(0, 32),
      updatedAt: now(),
    };

    const alerts = [];

    if (
      lastDeviceStatus.batteryPercent !== null &&
      lastDeviceStatus.isCharging !== true &&
      lastDeviceStatus.batteryPercent <= lowBatteryThreshold
    ) {
      alerts.push(await dispatchNotification("battery_low", {
        ...ctx,
        detail: { batteryPercent: lastDeviceStatus.batteryPercent },
      }));
    }

    if (
      lastDeviceStatus.temperatureSupported &&
      lastDeviceStatus.temperatureC !== null &&
      lastDeviceStatus.temperatureC >= highTempThresholdC
    ) {
      alerts.push(await dispatchNotification("thermal_high", {
        ...ctx,
        detail: { temperatureC: lastDeviceStatus.temperatureC },
      }));
    }

    return { status: { ...lastDeviceStatus }, alerts };
  }

  function getDeviceTelemetry() {
    return { ...lastDeviceStatus };
  }

  return {
    dispatchNotification,
    updateDeviceTelemetry,
    getDeviceTelemetry,
    formatNotification,
  };
}
