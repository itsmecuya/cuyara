const TITLES = {
  overview: "Dashboard",
  connection: "Pairing & Sesi",
  studio: "Studio & Inbox",
  plugins: "Fitur & Plugin",
  autoreply: "Automation Studio",
  groups: "Grup & Broadcast",
  security: "Keamanan & Webhook",
  users: "User & Database",
  logs: "Log & Pesan",
  settings: "Pengaturan",
  android: "Diagnostik",
  about: "About CUYARA Pro",
};

let lastStatus = null;
let allPlugins = [];
let allLogs = [];
let pluginLimit = 120;
let pluginFilter = "all";
let logFilter = "all";
let logSearchQuery = "";
let eventSource = null;
let pollTimer = null;
let toastTimer = null;

function $(id) { return document.getElementById(id); }

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function toast(msg, isError = false) {
  const el = $("global-toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle("err", Boolean(isError));
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 3000);
}

async function api(url, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  let body = opts.body;
  if (body && typeof body === "object" && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const res = await fetch(url, { credentials: "same-origin", ...opts, body, headers });
  if (res.status === 401) {
    $("pin-overlay")?.classList.remove("hidden");
    throw new Error("unauthorized_api_request: Panel terkunci (PIN diperlukan). Sesi WhatsApp tidak terpengaruh.");
  }
  const text = await res.text();
  try { return JSON.parse(text); } catch { return { ok: res.ok, error: text || `HTTP ${res.status}` }; }
}

function applyTheme(theme, accent) {
  const root = document.documentElement;
  const t = theme || localStorage.getItem("cuyara_theme") || "dark";
  const a = accent || localStorage.getItem("cuyara_accent_v2") || "amoled-purple";
  root.setAttribute("data-theme", t);
  root.setAttribute("data-accent", a);
  localStorage.setItem("cuyara_theme", t);
  localStorage.setItem("cuyara_accent_v2", a);
}

function applyUiMode(mode) {
  const m = mode === "teknis" ? "teknis" : "pemula";
  document.documentElement.setAttribute("data-mode", m);
  localStorage.setItem("cuyara_ui_mode", m);
  document.querySelectorAll("[data-ui-mode]").forEach((el) => {
    const active = el.dataset.uiMode === m;
    el.classList.toggle("active", active);
    const st = el.querySelector(".st-text");
    if (st) { st.textContent = active ? "Aktif" : "Pilih"; st.className = `st-text${active ? "" : " muted"}`; }
  });
}

function openSidebar() { $("sidebar").classList.add("open"); $("drawer-backdrop").classList.remove("hidden"); }
function closeSidebar() { $("sidebar").classList.remove("open"); if ($("inspector-drawer").classList.contains("hidden")) $("drawer-backdrop").classList.add("hidden"); }
function openInspector() { $("inspector-drawer").classList.remove("hidden"); $("drawer-backdrop").classList.remove("hidden"); renderInspectorLogs(); }
function closeInspector() { $("inspector-drawer").classList.add("hidden"); if (!$("sidebar").classList.contains("open")) $("drawer-backdrop").classList.add("hidden"); }

function renderActivitySvg(container, data) {
  if (!container) return;
  const rows = Array.isArray(data) && data.length ? data : [
    { label: "Min", messages: 0, commands: 0 }, { label: "Sen", messages: 0, commands: 0 },
    { label: "Sel", messages: 0, commands: 0 }, { label: "Rab", messages: 0, commands: 0 },
    { label: "Kam", messages: 0, commands: 0 }, { label: "Jum", messages: 0, commands: 0 },
    { label: "Hari ini", messages: 0, commands: 0 },
  ];
  const W = 640, H = 210, padL = 34, padR = 14, padT = 16, padB = 30;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const maxVal = Math.max(4, ...rows.map((r) => Math.max(Number(r.messages) || 0, Number(r.commands) || 0)));
  const xAt = (i) => padL + (rows.length > 1 ? (i / (rows.length - 1)) * plotW : plotW / 2);
  const yAt = (v) => padT + plotH - (Math.max(0, Number(v) || 0) / maxVal) * plotH;
  const line = (k) => rows.map((r, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(r[k]).toFixed(1)}`).join(" ");
  const area = (k) => `${line(k)} L${xAt(rows.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  const grid = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const val = Math.round(maxVal * (1 - t)), y = (padT + t * plotH).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="3 3"/><text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" fill="#64748b" font-size="10" font-family="JetBrains Mono, monospace">${val}</text>`;
  }).join("");
  const labels = rows.map((r, i) => `<text x="${xAt(i).toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#64748b" font-size="10" font-family="JetBrains Mono, monospace">${esc(r.label || "")}</text>`).join("");
  const dots = rows.map((r, i) => `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(r.messages).toFixed(1)}" r="3.2" fill="var(--accent)"><title>${esc(r.fullDate || r.label)}: ${r.messages || 0} pesan</title></circle><circle cx="${xAt(i).toFixed(1)}" cy="${yAt(r.commands).toFixed(1)}" r="3" fill="var(--cyan)"><title>${esc(r.fullDate || r.label)}: ${r.commands || 0} command</title></circle>`).join("");
  const accentColor = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#9333ea";
  const cyanColor = getComputedStyle(document.documentElement).getPropertyValue("--cyan").trim() || "#7c3aed";
  container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg"><defs><linearGradient id="cg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${accentColor}" stop-opacity="0.34"/><stop offset="100%" stop-color="${accentColor}" stop-opacity="0.02"/></linearGradient><linearGradient id="cg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${cyanColor}" stop-opacity="0.28"/><stop offset="100%" stop-color="${cyanColor}" stop-opacity="0.02"/></linearGradient></defs>${grid}<path d="${area("messages")}" fill="url(#cg1)"/><path d="${line("messages")}" fill="none" stroke="var(--accent)" stroke-width="2.2"/><path d="${area("commands")}" fill="url(#cg2)"/><path d="${line("commands")}" fill="none" stroke="var(--cyan)" stroke-width="2"/>${dots}${labels}</svg>`;
}

function renderMemorySparkline(container, history) {
  if (!container) return;
  const vals = (Array.isArray(history) ? history : []).map((p) => Number(p?.value ?? p) || 0).filter((v) => v > 0);
  if (vals.length < 2) { container.innerHTML = `<div class="meta-line">Mengumpulkan sampel memori proses...</div>`; return; }
  const W = 380, H = 86, min = Math.max(0, Math.min(...vals) * 0.85), max = Math.max(min + 10, Math.max(...vals) * 1.1);
  const xAt = (i) => 6 + (i / (vals.length - 1)) * (W - 12);
  const yAt = (v) => 12 + (H - 28) - ((v - min) / (max - min)) * (H - 28);
  const d = vals.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
  container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg"><defs><linearGradient id="mg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f59e0b" stop-opacity="0.28"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0.02"/></linearGradient></defs><path d="${d} L${xAt(vals.length - 1).toFixed(1)},${H - 16} L${xAt(0).toFixed(1)},${H - 16} Z" fill="url(#mg1)"/><path d="${d}" fill="none" stroke="var(--warn)" stroke-width="2"/><text x="6" y="${H - 3}" fill="#64748b" font-size="10" font-family="JetBrains Mono, monospace">Min ${Math.round(min)} · Max ${Math.round(max)} MB</text><text x="${W - 6}" y="${H - 3}" text-anchor="end" fill="#fbbf24" font-size="10" font-family="JetBrains Mono, monospace">${Math.round(vals[vals.length - 1])} MB</text></svg>`;
}

function setWaMethod(method) {
  const m = method === "pairing" ? "pairing" : "qr";
  $("wa-method").value = m;
  document.querySelectorAll("[data-wa-method]").forEach((b) => b.classList.toggle("active", b.dataset.waMethod === m));
  $("wa-phone-wrap").classList.toggle("hidden", m !== "pairing");
}

function switchTab(tab, presetCat = null) {
  closeSidebar();
  document.querySelectorAll(".nav-btn, .bnav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".tab").forEach((s) => s.classList.toggle("active", s.id === `tab-${tab}`));
  $("page-title").textContent = TITLES[tab] || "CUYARA Pro";

  if (tab === "overview") loadAnalyticsAndNotifs();
  if (tab === "plugins") {
    loadPlugins().then(() => { if (presetCat !== null) { $("plugin-cat").value = presetCat; renderPlugins(); } });
    loadPresets();
  }
  if (tab === "security") { loadSecurity(); loadAntiSpamConfig(); loadWebhooks(); loadAuditLog(); }
  if (tab === "logs") { loadLogs(); loadMessages(); }
  if (tab === "studio") loadHistory();
  if (tab === "users") { loadUsers(); loadDatabase(); }
  if (tab === "groups") { loadGroups(); loadScheduler(); loadBroadcast(); }
  if (tab === "autoreply") loadAutoReplies();
  if (tab === "settings") loadAnalyticsAndNotifs();
  if (tab === "android") loadDiagnostics();
}

function renderStatus(s) {
  if (!s || typeof s !== "object") return;
  lastStatus = s;
  try {
    const waStatus = s.status || "stopped";
    const isConnected = waStatus === "connected";
    const isReconnecting = waStatus === "reconnecting" || (Boolean(s.isRecovering) && waStatus === "connecting");
    const isStarting = waStatus === "starting" || waStatus === "connecting" || Boolean(s.pairingPending);
    const statusLabel = s.statusLabel || (isConnected ? "Connected & Running" : isReconnecting ? "Reconnecting" : isStarting ? "Starting" : waStatus === "error" ? "Error" : "Stopped");
    const startDisabled = s.startDisabled !== undefined ? Boolean(s.startDisabled) : (isConnected || isReconnecting || isStarting || waStatus === "pairing" || waStatus === "qr");
    const stopDisabled = s.stopDisabled !== undefined ? Boolean(s.stopDisabled) : (waStatus === "stopped" && !isStarting);

    const phoneText = s.connectedUser?.phone ? `+${s.connectedUser.phone}` : "Belum terhubung";
    const sessionText = isConnected
      ? "Terhubung & aktif"
      : s.sessionCorrupt
        ? "Sesi rusak (tidak dihapus otomatis)"
        : isReconnecting
          ? "Menyambung ulang otomatis..."
          : s.isRecovering || (waStatus === "connecting" && s.hasSavedSession)
            ? "Memulihkan sesi tersimpan..."
            : s.pairingCode
              ? "Menunggu input kode"
              : s.qrDataUrl
                ? "Menunggu scan QR"
                : s.hasSavedSession
                  ? "Sesi tersimpan (siap sambung)"
                  : "Belum ada sesi (perlu pairing)";

    $("hero-version").textContent = `v${s.version || "1.0.0"}`;
    $("hero-active-acc").textContent = `${s.activeAccountLabel || "Akun Utama"} (${statusLabel})`;
    $("topbar-conn-text").textContent = isConnected ? `Connected & Running (${phoneText})` : statusLabel;
    $("sidebar-foot-meta").textContent = `v${s.version || "1.0.0"} · ${s.memoryMb || 0} MB`;

    // Sync Start / Stop / Reconnect buttons strictly to runtime status
    for (const startBtnId of ["cs-start", "btn-hero-start", "btn-wa-start"]) {
      const btn = $(startBtnId);
      if (!btn) continue;
      btn.disabled = startDisabled;
      if (startBtnId === "cs-start") btn.querySelector("span").textContent = isConnected ? "Running" : isReconnecting ? "Reconnecting" : isStarting ? "Starting..." : "Start Bot";
      if (startBtnId === "btn-hero-start") btn.textContent = isConnected ? "Connected & Running" : isReconnecting ? "Reconnecting..." : isStarting ? "Starting..." : "Start Bot (Tautkan WA)";
      if (startBtnId === "btn-wa-start") btn.textContent = isConnected ? "Terhubung" : isReconnecting ? "Reconnecting..." : isStarting ? "Starting..." : "Mulai Tautkan";
    }
    for (const stopBtnId of ["cs-stop", "btn-hero-stop", "btn-wa-stop"]) {
      const btn = $(stopBtnId);
      if (btn) btn.disabled = stopDisabled;
    }

    // Control Strip
    const switcher = $("account-switcher");
    const accs = s.accounts || [];
    switcher.innerHTML = accs.map((a) => `<option value="${esc(a.id)}" ${a.isActive ? "selected" : ""}>${esc(a.label)} (${esc(a.status.toUpperCase())})</option>`).join("");
    $("cs-phone").textContent = phoneText;
    $("cs-session").textContent = sessionText;
    $("cs-session").style.color = isConnected ? "var(--accent)" : "var(--warn-text)";

    // Onboarding Callout
    const ob = $("onboarding-callout");
    ob.className = `callout ${isConnected ? "ok" : "warn"}`;
    $("ob-kicker").textContent = isConnected ? "Terhubung · Siap Digunakan" : "Langkah 1 · Tautkan Akun";
    $("ob-kicker").style.color = isConnected ? "var(--accent)" : "var(--warn-text)";
    $("ob-title").textContent = isConnected ? `WhatsApp Aktif sebagai ${s.connectedUser?.name || "Bot"}` : "Hubungkan Nomor WhatsApp Anda";
    $("ob-desc").textContent = isConnected ? `Nomor ${phoneText} terhubung. Gunakan Studio atau Fitur & Plugin untuk mengatur bot.` : "Pindai QR Code atau gunakan Pairing Code agar bot dapat membaca pesan dan menjalankan perintah otomatis.";
    $("btn-ob-pairing").textContent = isConnected ? "Kelola Sesi" : "Buka Pairing Sekarang";

    // Mini tiles & Right Runtime panel
    $("tile-wa").textContent = `WA: ${waStatus}`;
    $("tile-cache").textContent = `${s.cache?.hitRatePct ?? 0}% hit`;
    $("tile-cache-sub").textContent = `${s.cache?.entries ?? 0}/${s.cache?.maxEntries ?? 500} entri`;
    $("tile-queue").textContent = `${s.queue?.active ?? 0}/${s.queue?.concurrency ?? 2} aktif`;
    $("tile-queue-sub").textContent = `avg ${s.queue?.avgWaitMs ?? 0} ms`;

    $("rt-sub").textContent = isConnected ? "Socket WhatsApp aktif" : "Belum terhubung";
    $("rt-acc").textContent = `${s.activeAccountLabel || "Akun Utama"} (${waStatus.toUpperCase()})`;
    $("rt-phone").textContent = phoneText;
    $("rt-session").textContent = sessionText;
    $("rt-session").style.color = isConnected ? "var(--accent)" : "var(--warn-text)";
    $("rt-plugins").textContent = `${s.enabledPluginCount ?? 0}/${s.pluginCount ?? 0}`;
    $("rt-uptime-msg").textContent = `${s.uptime || "-"} · ${s.stats?.messagesReceived ?? 0} / ${(s.stats?.commandsExecuted ?? 0) + (s.stats?.commandsFromApp ?? 0)}`;
    $("rt-mode-prefix").textContent = `${String(s.mode || "self").toUpperCase()} · ${s.prefix || "."}`;
    $("rt-mem").textContent = `${s.memoryMb || 0} MB`;
    $("uptime-label").textContent = `Uptime ${s.uptime || "-"}`;

    // Inspector metrics
    $("ins-status").textContent = waStatus.toUpperCase();
    $("ins-mem").textContent = `${s.memoryMb || 0} MB`;
    $("ins-uptime").textContent = s.uptime || "-";
    $("ins-cache").textContent = `${s.cache?.entries ?? 0}/${s.cache?.maxEntries ?? 500} (${s.cache?.hitRatePct ?? 0}%)`;
    $("ins-queue").textContent = `${s.queue?.active ?? 0}/${s.queue?.concurrency ?? 2} (avg ${s.queue?.avgWaitMs ?? 0}ms)`;
    $("ins-plugins").textContent = `${s.enabledPluginCount ?? 0}/${s.pluginCount ?? 0}`;

    // Feature toggle tiles
    const setFt = (id, on) => { $(id).classList.toggle("on", Boolean(on)); $(`${id}-st`).textContent = on ? "ON" : "OFF"; $(`${id}-st`).style.color = on ? "var(--accent)" : "var(--muted)"; };
    setFt("ft-autoread", s.features?.autoRead);
    setFt("ft-autotyping", s.features?.autoTyping);
    setFt("ft-anticall", s.features?.antiCall);

    // Pairing Tab
    $("pair-status-label").textContent = isConnected ? "Terhubung" : "Belum terhubung";
    $("pair-status-label").style.color = isConnected ? "var(--accent)" : "var(--muted)";
    $("pair-acc-name").textContent = s.activeAccountLabel || "Akun Utama";
    $("pair-phone").textContent = phoneText;
    $("pair-session").textContent = sessionText;
    $("pair-session").style.color = isConnected ? "var(--accent)" : "var(--warn-text)";

    const authBox = $("wa-auth-box");
    if (isConnected) {
      authBox.innerHTML = `<div style="color:var(--accent);font-weight:600;">Terhubung sebagai ${esc(s.connectedUser?.name || "Bot")}<div class="meta-line mono">${esc(phoneText)}</div></div>`;
    } else if (s.pairingCode) {
      authBox.innerHTML = `<div><div class="meta-line">Kode Pairing (masukkan di WhatsApp &rarr; Perangkat Tertaut)</div><div class="mono" style="font-size:24px;font-weight:700;letter-spacing:3px;color:var(--accent);margin:8px 0;">${esc(s.pairingCode)}</div><button type="button" class="btn small" id="btn-copy-pair-code">Salin Kode</button></div>`;
      $("btn-copy-pair-code")?.addEventListener("click", () => {
        navigator.clipboard?.writeText(s.pairingCode).then(() => toast("Kode pairing disalin!")).catch(() => toast(s.pairingCode));
      });
    } else if (s.qrDataUrl) {
      authBox.innerHTML = `<div><img src="${esc(s.qrDataUrl)}" alt="QR Code WhatsApp" style="border-radius:10px;max-width:200px;background:#fff;padding:6px;"><div class="meta-line" style="margin-top:8px;">Pindai dari WhatsApp &rarr; Perangkat Tertaut</div></div>`;
    } else if (s.isRecovering || (waStatus === "connecting" && s.hasSavedSession)) {
      authBox.innerHTML = `<div><div style="font-weight:600;color:var(--cyan);">Memulihkan sesi WhatsApp tersimpan...</div><div class="meta-line" style="margin-top:6px;">Menyambung ulang otomatis tanpa perlu pairing ulang.</div></div>`;
    } else if (s.pairingPending || waStatus === "connecting") {
      authBox.innerHTML = `<div><div style="font-weight:600;color:var(--cyan);">Menghubungi server WhatsApp...</div><div class="meta-line" style="margin-top:6px;">${s.authMethod === "qr" ? "Menunggu QR Code dari WhatsApp..." : "Menunggu Kode Pairing 8 digit..."}</div></div>`;
    } else if (s.sessionCorrupt) {
      authBox.innerHTML = `<div class="err-text">File kredensial sesi rusak/tidak terbaca. Sesi tidak dihapus otomatis agar data tidak hilang — gunakan Logout eksplisit bila ingin pairing ulang.</div>`;
    } else if (s.lastError) {
      authBox.innerHTML = `<div class="err-text">${esc(s.lastError)}</div>`;
    } else if (s.hasSavedSession) {
      authBox.innerHTML = `<div style="color:var(--accent);font-weight:600;">Sesi WhatsApp tersimpan<div class="meta-line" style="margin-top:6px;">Tekan "Mulai Tautkan" atau "Reconnect" untuk menyambung ulang tanpa pairing baru.</div></div>`;
    } else {
      authBox.innerHTML = `<div class="meta-line">Tekan "Mulai Tautkan" untuk menerima QR Code / Pairing Code dari WhatsApp.</div>`;
    }

    $("accounts-list").innerHTML = accs.map((a) => `
      <div class="row">
        <div><div class="row-title">${esc(a.label)}</div><div class="row-meta mono">${esc(a.id)} · ${esc(a.status)}${a.lastPhone ? ` · +${esc(a.lastPhone)}` : ""}</div></div>
        <div class="row-actions">
          ${a.isActive ? '<span class="st-ok">Aktif</span>' : `<button type="button" class="btn small" onclick="window.__selectAccount('${esc(a.id)}')">Pilih</button>`}
          ${a.isDefault ? "" : `<button type="button" class="btn small danger" onclick="window.__deleteAccount('${esc(a.id)}')">Hapus</button>`}
        </div>
      </div>`).join("") || '<div class="meta-line">Belum ada akun.</div>';

    renderActivitySvg($("activity-chart"), s.activity?.daily || []);
    renderMemorySparkline($("memory-chart"), s.activity?.memoryHistory || []);

    $("top-categories").innerHTML = (s.topCategories || []).map((c) => `<button type="button" class="cat-cell" onclick="window.__openCategory('${esc(c.name)}')"><span>${esc(c.name)}</span><strong>${c.count}</strong></button>`).join("") || '<div class="meta-line" style="padding:12px;">Belum ada kategori.</div>';

    $("set-bot-name").value = s.name || "";
    $("set-owner-name").value = s.owner || "";
    $("set-mode").value = s.mode || "self";
    $("set-prefix").value = s.prefix || ".";
    $("set-autoread").checked = Boolean(s.features?.autoRead);
    $("set-autotyping").checked = Boolean(s.features?.autoTyping);
    $("set-anticall").checked = Boolean(s.features?.antiCall);
  } catch (err) { console.error("[renderStatus]", err); }
}

window.__openCategory = (cat) => switchTab("plugins", cat);
window.__selectAccount = async (id) => { const r = await api("/api/accounts/active", { method: "POST", body: { id } }); if (r.status) renderStatus(r.status); toast("Akun aktif diperbarui."); };
window.__deleteAccount = async (id) => { const r = await api("/api/accounts/delete", { method: "POST", body: { id } }); if (r.status) renderStatus(r.status); toast(r.ok ? "Akun dihapus." : (r.error || "Gagal."), !r.ok); };

async function toggleFeatureFlag(key) {
  if (!lastStatus) return;
  const nextVal = !Boolean(lastStatus.features?.[key]);
  const r = await api("/api/settings", { method: "POST", body: { [key]: nextVal } });
  if (r.status) renderStatus(r.status);
  toast(`${key} ${nextVal ? "diaktifkan" : "dinonaktifkan"}.`);
}

async function loadAnalyticsAndNotifs() {
  try {
    const [an, nf] = await Promise.all([api("/api/analytics"), api("/api/notifications")]);
    if (an?.ok) {
      $("analytics-grid").innerHTML = `
        <div class="stat-cell"><span class="meta-line">Avg latency</span><strong>${an.avgLatencyMs ?? 0} ms</strong></div>
        <div class="stat-cell"><span class="meta-line">P95 latency</span><strong>${an.p95LatencyMs ?? 0} ms</strong></div>
        <div class="stat-cell"><span class="meta-line">Success rate</span><strong>${an.successRate ?? 100}%</strong></div>
        <div class="stat-cell"><span class="meta-line">Total eksekusi</span><strong>${an.totalExec ?? 0}</strong></div>`;
      $("rt-latency").textContent = `${an.avgLatencyMs ?? 0} ms`;
      $("rt-success").textContent = `${an.successRate ?? 100}%`;
      if (an.alertRules) {
        $("al-enabled").checked = Boolean(an.alertRules.enabled);
        $("al-ram").value = an.alertRules.maxRamMb ?? 850;
        $("al-streak").value = an.alertRules.errorStreak ?? 3;
      }
    }
    const unread = (nf?.notifications || []).filter((n) => !n.read);
    $("notif-dot").classList.toggle("hidden", unread.length === 0);
    $("notif-banner").classList.toggle("hidden", unread.length === 0);
    if (unread.length) {
      $("notif-list").innerHTML = unread.slice(0, 5).map((n) => `<div class="row"><div><div class="row-title">${esc(n.title)}</div><div class="row-meta">${esc(n.detail)}</div></div><span class="${n.level === "err" ? "st-err" : "st-warn"}">${esc(n.level || "warn")}</span></div>`).join("");
    }
  } catch {}
}

async function loadPresets() {
  try {
    const res = await api("/api/plugins/presets");
    $("presets-grid").innerHTML = (res.presets || []).map((p) => `<div class="preset-item"><div><div class="row-title">${esc(p.name)}</div><div class="plugin-desc" style="margin-top:4px;">${esc(p.description)}</div></div><button type="button" class="btn small emerald-outline" style="align-self:flex-start;" onclick="window.__applyPreset('${esc(p.id)}')">Terapkan</button></div>`).join("");
  } catch {}
}
window.__applyPreset = async (presetId) => {
  const res = await api("/api/plugins/preset", { method: "POST", body: { presetId } });
  $("preset-status").textContent = res.ok ? `Preset "${res.name}" aktif (${res.enabled} ON · ${res.disabled} OFF)` : (res.error || "Gagal");
  toast(res.ok ? `Preset "${res.name}" diterapkan.` : (res.error || "Gagal."), !res.ok);
  loadPlugins();
};

async function loadPlugins() {
  try {
    const res = await api("/api/plugins");
    allPlugins = res.plugins || [];
    const cats = [...new Set(allPlugins.map((p) => p.category))].sort();
    const sel = $("plugin-cat"), cur = sel.value;
    sel.innerHTML = '<option value="">Semua Kategori</option>' + cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    sel.value = cur;
    renderPlugins();
  } catch { toast("Gagal memuat daftar plugin.", true); }
}

function renderPlugins() {
  const q = $("plugin-search").value.trim().toLowerCase(), cat = $("plugin-cat").value;
  const filtered = allPlugins.filter((p) => {
    if (cat && p.category !== cat) return false;
    if (pluginFilter === "enabled" && !p.isEnabled) return false;
    if (pluginFilter === "disabled" && p.isEnabled) return false;
    if (pluginFilter === "favorite" && !p.favorite) return false;
    return !q || p.name.includes(q) || (p.alias || []).some((a) => a.includes(q)) || (p.description || "").toLowerCase().includes(q);
  });
  $("plugin-count-label").textContent = `${filtered.length} dari ${allPlugins.length} plugin`;
  $("plugins-list").innerHTML = filtered.slice(0, pluginLimit).map((p) => `
    <div class="plugin-item">
      <div class="plugin-head">
        <span class="plugin-name">.${esc(p.name)}</span>
        <div class="row-actions" style="gap:4px;">
          <button type="button" class="star-btn ${p.favorite ? "on" : ""}" onclick="window.__favPlugin('${esc(p.name)}', ${!p.favorite})">${p.favorite ? "★" : "☆"}</button>
          <button type="button" class="btn small ${p.isEnabled ? "solid" : ""}" onclick="window.__togglePlugin('${esc(p.name)}', ${!p.isEnabled})">${p.isEnabled ? "ON" : "OFF"}</button>
        </div>
      </div>
      <div class="meta-line">${esc(p.category)}${(p.alias || []).length ? ` · ${esc(p.alias.slice(0, 3).join(", "))}` : ""}</div>
      <div class="plugin-desc">${esc(p.description || p.usage || "")}</div>
    </div>`).join("") || '<div class="meta-line" style="padding:18px;background:var(--surface);">Tidak ada plugin cocok.</div>';
  $("btn-plugins-more").classList.toggle("hidden", filtered.length <= pluginLimit);
}
window.__togglePlugin = async (name, enabled) => { await api("/api/plugins/toggle", { method: "POST", body: { name, enabled } }); const x = allPlugins.find((p) => p.name === name); if (x) x.isEnabled = enabled; renderPlugins(); };
window.__favPlugin = async (name, favorite) => { await api("/api/plugins/favorite", { method: "POST", body: { name, favorite } }); const x = allPlugins.find((p) => p.name === name); if (x) x.favorite = favorite; renderPlugins(); };

async function runPluginAudit() {
  $("audit-card").classList.remove("hidden");
  $("audit-summary").textContent = "Memindai seluruh file plugin...";
  const res = await api("/api/plugins/audit");
  $("audit-summary").textContent = `${res.totalFiles} file · ${res.categoryCount} kategori · ${res.duplicateCount} duplikat · ${res.dangerousCount} memakai eval/child_process`;
  $("audit-body").innerHTML = [
    ...(res.duplicates || []).slice(0, 20).map((d) => `<div class="row"><div><div class="row-title">Duplikat: ${esc(d.name)}</div><div class="row-meta mono">${esc(d.locations.join(" · "))}</div></div><span class="st-warn">${d.count}x</span></div>`),
    ...(res.topExternalDomains || []).slice(0, 12).map((d) => `<div class="row"><div><div class="row-title mono">${esc(d.domain)}</div><div class="row-meta">Domain eksternal</div></div><span class="st-muted">${d.count} ref</span></div>`),
  ].join("") || '<div class="meta-line">Tidak ada temuan.</div>';
}

// API fallback UI removed per CUYARA Pro spec; internal backend API routes remain intact.

async function loadSecurity() {
  try {
    const res = await api("/api/security/status");
    $("sec-status").innerHTML = `<div class="stat-cell"><span class="meta-line">Sesi aktif</span><strong>${res.activeSessions || 0}</strong></div><div class="stat-cell"><span class="meta-line">IP terkunci</span><strong>${(res.activeLockouts || []).length}</strong></div><div class="stat-cell"><span class="meta-line">CSP &amp; headers</span><strong>${res.headersHardened ? "ON" : "OFF"}</strong></div><div class="stat-cell"><span class="meta-line">CSRF origin</span><strong>${res.csrfOriginCheck ? "ON" : "OFF"}</strong></div>`;
  } catch {}
}
async function loadAntiSpamConfig() { try { const r = await api("/api/antispam/config"); const c = r.config || {}; $("as-enabled").checked = c.enabled !== false; $("as-warn").value = c.warnThreshold ?? 40; $("as-block").value = c.blockThreshold ?? 70; } catch {} }
async function loadWebhooks() { try { const r = await api("/api/webhooks"); $("wh-list").innerHTML = (r.webhooks || []).map((w) => `<div class="row"><div><div class="row-title">${esc(w.name)} · ${esc(w.type)}</div><div class="row-meta mono">${esc(w.url)}</div></div><button type="button" class="btn small danger" onclick="window.__delWh('${esc(w.id)}')">Hapus</button></div>`).join("") || '<div class="meta-line">Belum ada webhook.</div>'; } catch {} }
window.__delWh = async (id) => { await api("/api/webhooks/delete", { method: "POST", body: { id } }); loadWebhooks(); };
async function loadAuditLog() { try { const r = await api("/api/security/audit"); $("audit-log-list").innerHTML = (r.entries || []).slice(0, 30).map((e) => `<div class="row"><div><div class="row-title">${esc(e.action)}</div><div class="row-meta">${esc(e.detail)} · ${esc(e.ip)}</div></div><span class="meta-line mono">${new Date(e.ts).toLocaleString("id-ID")}</span></div>`).join("") || '<div class="meta-line">Belum ada aktivitas keamanan.</div>'; } catch {} }

function renderLogLines(box, rows) {
  if (!box) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 52;
  const prevScrollTop = box.scrollTop;
  box.innerHTML = rows.slice(-220).map((l) => `<div class="log-line log-${esc(l.level || "info")}">[${new Date(l.ts).toLocaleTimeString("id-ID")}] [${esc(l.tag)}] ${esc(l.text)}</div>`).join("") || '<div class="meta-line">Belum ada log yang sesuai.</div>';
  box.scrollTop = nearBottom ? box.scrollHeight : prevScrollTop;
}
function getFilteredLogs() {
  const q = logSearchQuery.trim().toLowerCase();
  return allLogs.filter((l) => {
    if (logFilter !== "all" && l.level !== logFilter) return false;
    if (!q) return true;
    return `${l.tag || ""} ${l.text || ""} ${l.level || ""}`.toLowerCase().includes(q);
  });
}
function renderLogs() { renderLogLines($("logs-box"), getFilteredLogs()); }
function renderInspectorLogs() { renderLogLines($("ins-logs"), allLogs.slice(-80)); }
function appendLog(l) {
  if (!l) return;
  allLogs.push(l);
  if (allLogs.length > 350) allLogs.shift();
  const q = logSearchQuery.trim().toLowerCase();
  const matchLevel = logFilter === "all" || l.level === logFilter;
  const matchSearch = !q || `${l.tag || ""} ${l.text || ""} ${l.level || ""}`.toLowerCase().includes(q);
  if (matchLevel && matchSearch) renderLogs();
  if (!$("inspector-drawer").classList.contains("hidden")) renderInspectorLogs();
}
async function loadLogs() { try { const r = await api("/api/logs"); allLogs = r.logs || []; renderLogs(); } catch {} }
async function loadMessages() { try { const r = await api("/api/messages"); $("messages-list").innerHTML = (r.messages || []).slice(0, 40).map((m) => `<div class="row"><div><div class="row-title">${esc(m.name)}</div><div class="row-meta">${esc(m.preview)}</div></div><span class="meta-line">${m.isGroup ? "Grup" : "Private"}</span></div>`).join("") || '<div class="meta-line">Belum ada pesan masuk.</div>'; } catch {} }
async function loadHistory() { try { const r = await api("/api/history"); $("cmd-history").innerHTML = (r.history || []).slice(0, 12).map((h) => `<div class="row" style="cursor:pointer;" onclick="window.__rerunCmd('${esc(h.command)}')"><div><div class="row-title mono">${esc(h.command)}</div><div class="row-meta">${esc(h.category)} · ${h.elapsedMs} ms</div></div><span class="${h.ok ? "st-ok" : "st-err"}">${h.ok ? "OK" : "ERR"}</span></div>`).join("") || '<div class="meta-line">Belum ada riwayat.</div>'; } catch {} }
window.__rerunCmd = (cmd) => { $("cmd-input").value = cmd; $("cmd-input").focus(); };

function pushWaBubble(side, text, images = [], isErr = false) {
  const thread = $("wa-thread"), div = document.createElement("div");
  div.className = `wa-bubble ${side}${isErr ? " err" : ""}`;
  div.textContent = text;
  for (const img of images) { const el = document.createElement("img"); el.src = img.dataUrl; el.alt = "Output plugin"; div.appendChild(el); }
  thread.appendChild(div);
  if (thread.children.length > 40) thread.removeChild(thread.firstChild);
  thread.scrollTop = thread.scrollHeight;
}

async function loadUsers() { try { const r = await api("/api/users"), sm = r.summary || {}; $("users-summary").textContent = `Total ${sm.total || 0} · Owner ${sm.owners || 0} · Premium ${sm.premium || 0} · Ban ${sm.banned || 0}`; $("users-list").innerHTML = (r.users || []).slice(0, 100).map((u) => `<div class="row"><div><div class="row-title">${esc(u.name)}</div><div class="row-meta mono">+${esc(u.number)} · Lv ${u.level} · Energi ${u.energi}${u.isOwner ? " · Owner" : ""}${u.isPremium ? " · Premium" : ""}${u.isBanned ? " · Ban" : ""}</div></div><button type="button" class="btn small danger" onclick="window.__delUser('${esc(u.number)}')">Hapus</button></div>`).join("") || '<div class="meta-line">Belum ada data user.</div>'; } catch {} }
window.__delUser = async (number) => {
  const r = await api("/api/users/delete", { method: "POST", body: { number } });
  if (!r.ok) return toast(r.error || "Gagal menghapus user.", true);
  loadUsers();
  toast("User dihapus.");
};
async function loadDatabase() { try { const r = await api("/api/database"); $("db-files").innerHTML = (r.files || []).map((f) => `<button type="button" class="cat-cell" onclick="window.__previewDb('${esc(f.key)}')"><span>${esc(f.file)}</span><strong>${f.count}</strong></button>`).join(""); } catch {} }
window.__previewDb = async (key) => { const r = await api(`/api/database?preview=${encodeURIComponent(key)}`); if (r.preview) { $("db-preview").classList.remove("hidden"); $("db-preview").textContent = r.preview.content; } };
async function loadGroups() { try { const r = await api("/api/groups/managed"); $("groups-list").innerHTML = (r.groups || []).map((g) => `<div class="row"><div><div class="row-title">${esc(g.name)}</div><div class="row-meta mono">${esc(g.id)} · ${g.size} anggota</div></div><div class="row-actions"><span class="${g.live ? "st-ok" : "st-muted"}">${g.live ? "Aktif" : "Tersimpan"}</span><button type="button" class="btn small danger" onclick="window.__removeSewa('${esc(g.id)}')">Hapus</button></div></div>`).join("") || '<div class="meta-line">Belum ada grup.</div>'; } catch {} }
window.__removeSewa = async (jid) => { await api("/api/sewa/remove", { method: "POST", body: { jid } }); loadGroups(); };
async function loadScheduler() { try { const r = await api("/api/scheduler"); $("scheduler-jobs").innerHTML = (r.status?.schedulers || []).map((j) => `<div class="row"><div><div class="row-title">${esc(j.name)}</div><div class="row-meta mono">${esc(j.key)}</div></div><button type="button" class="btn small ${j.running ? "solid" : ""}" onclick="window.__toggleScheduler('${esc(j.key)}', ${!j.running})">${j.running ? "Aktif" : "Nonaktif"}</button></div>`).join(""); } catch {} }
window.__toggleScheduler = async (key, start) => { const r = await api("/api/scheduler/toggle", { method: "POST", body: { key, start } }); toast(r.ok ? "Scheduler diperbarui." : "Gagal.", !r.ok); loadScheduler(); };
async function loadBroadcast() { try { const b = await api("/api/broadcast/state"); $("bc-status").textContent = `Status ${b.status} · Terkirim ${b.sent}/${b.total} · Gagal ${b.failed}${b.checkpoint ? ` · Checkpoint ${b.checkpoint.index}/${b.checkpoint.total}` : ""}`; } catch {} }
async function loadAutoReplies() { try { const r = await api("/api/autoreply"); $("ar-list").innerHTML = (r.rules || []).map((x) => `<div class="row"><div><div class="row-title">${esc(x.trigger)}</div><div class="row-meta">${esc(x.matchType)} · ${esc(x.scope)} · ${esc(x.reply)}</div></div><div class="row-actions"><button type="button" class="btn small ${x.enabled !== false ? "solid" : ""}" onclick="window.__toggleAr('${esc(x.id)}', ${x.enabled === false})">${x.enabled !== false ? "ON" : "OFF"}</button><button type="button" class="btn small danger" onclick="window.__delAr('${esc(x.id)}')">Hapus</button></div></div>`).join("") || '<div class="meta-line" style="margin:auto;text-align:center;">Belum ada aturan auto-reply kata kunci. Tambahkan aturan seperti <strong>harga</strong> atau <strong>alamat</strong> di formulir.</div>'; } catch {} }
window.__toggleAr = async (id, enabled) => { await api("/api/autoreply/toggle", { method: "POST", body: { id, enabled } }); loadAutoReplies(); };
window.__delAr = async (id) => { await api("/api/autoreply/delete", { method: "POST", body: { id } }); loadAutoReplies(); };
async function loadDiagnostics() { try { const r = await api("/api/diagnostics"); $("diag-summary").textContent = `Node v${r.nodeVersion} · ${r.platform} · RSS ${r.rssMb} MB · Plugin ${r.pluginCount} · Queue ${r.queue?.active ?? 0}/${r.queue?.concurrency ?? 2} · Cache ${r.cache?.hitRatePct ?? 0}%`; $("diag-list").innerHTML = (r.checks || []).map((c) => `<div class="row"><div><div class="row-title">${esc(c.label)}</div><div class="row-meta">${esc(c.detail)}</div></div><span class="${c.ok ? "st-ok" : "st-err"}">${c.ok ? "OK" : "Cek"}</span></div>`).join(""); } catch {} }

function connectStream() {
  if (eventSource) try { eventSource.close(); } catch {}
  const es = new EventSource("/api/events");
  eventSource = es;
  es.onopen = () => { clearInterval(pollTimer); pollTimer = null; };
  es.onerror = () => { if (!pollTimer) pollTimer = setInterval(async () => { try { renderStatus(await api("/api/status")); } catch {} }, 15000); };
  es.addEventListener("status", (e) => { try { renderStatus(JSON.parse(e.data)); } catch {} });
  es.addEventListener("init", (e) => { try { const d = JSON.parse(e.data); if (Array.isArray(d.logs)) { allLogs = d.logs; renderLogs(); renderInspectorLogs(); } } catch {} });
  es.addEventListener("log", (e) => { try { appendLog(JSON.parse(e.data)); } catch {} });
  es.addEventListener("notification", loadAnalyticsAndNotifs);
  es.addEventListener("logs_cleared", () => { allLogs = []; renderLogs(); renderInspectorLogs(); });
  es.addEventListener("broadcast", (e) => { try { const b = JSON.parse(e.data); $("bc-status").textContent = `Status ${b.status} · Terkirim ${b.sent}/${b.total} · Gagal ${b.failed}`; } catch {} });
}

async function runAppUpdateCheck() {
  const btn = $("btn-check-update");
  const statusText = $("upd-status-text");
  const details = $("upd-details");
  const latestEl = $("upd-latest");
  const dlBtn = $("btn-download-update");
  const logEl = $("upd-changelog");
  const noteEl = $("upd-note");
  if (!btn || !statusText) return;
  btn.disabled = true;
  statusText.textContent = "Memeriksa release terbaru di github.com/itsmecuya/CUYARA...";
  try {
    const r = await api("/api/app/update-check");
    if ($("upd-current") && r.currentVersion) $("upd-current").textContent = `v${r.currentVersion}`;
    statusText.textContent = r.message || "Pemeriksaan selesai.";
    if (r.releaseUrl && $("link-releases")) $("link-releases").href = r.releaseUrl;
    details?.classList.remove("hidden");
    if (r.latestVersion) {
      latestEl.textContent = r.updateAvailable ? `Versi Terbaru: v${r.latestVersion}` : `Versi Release: v${r.latestVersion}`;
    } else {
      latestEl.textContent = "Belum ada release publik";
    }
    if (r.updateAvailable && r.apkAsset?.downloadUrl) {
      dlBtn.href = r.apkAsset.downloadUrl;
      dlBtn.textContent = `Download ${r.apkAsset.name}`;
      dlBtn.classList.remove("hidden");
      noteEl.textContent = "Instalasi APK selalu membutuhkan konfirmasi pengguna melalui Android Package Installer resmi. Pastikan signature cocok dan verifikasi checksum SHA-256 bila tersedia.";
    } else {
      dlBtn.classList.add("hidden");
      noteEl.textContent = r.downgradeBlocked ? "Downgrade otomatis dicegah." : "";
    }
    if (r.changelog) {
      logEl.textContent = r.changelog;
      logEl.classList.remove("hidden");
    } else {
      logEl.classList.add("hidden");
    }
    toast(r.updateAvailable ? `Update v${r.latestVersion} tersedia.` : (r.message || "Tidak ada pembaruan baru."), !r.ok);
  } catch (err) {
    statusText.textContent = "Gagal memeriksa pembaruan. Periksa koneksi internet Anda.";
    toast("Gagal memeriksa pembaruan.", true);
  } finally {
    btn.disabled = false;
  }
}

async function boot() {
  applyTheme();
  applyUiMode(localStorage.getItem("cuyara_ui_mode") || "pemula");
  if ("caches" in window) caches.keys().then((ks) => ks.filter((k) => k !== "cuyara-pro-v20").forEach((k) => caches.delete(k))).catch(() => {});
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").then((r) => r.update()).catch(() => {});

  // Drawers
  $("btn-open-sidebar").addEventListener("click", openSidebar);
  $("btn-close-sidebar").addEventListener("click", closeSidebar);
  $("bnav-more").addEventListener("click", openSidebar);
  $("btn-open-inspector").addEventListener("click", openInspector);
  $("btn-hero-inspector").addEventListener("click", openInspector);
  $("btn-close-inspector").addEventListener("click", closeInspector);
  $("drawer-backdrop").addEventListener("click", () => { closeSidebar(); closeInspector(); });
  $("btn-ins-open-logs").addEventListener("click", () => { closeInspector(); switchTab("logs"); });

  // Theme & UI Mode
  $("btn-theme-toggle").addEventListener("click", () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"));
  $("btn-set-light").addEventListener("click", () => applyTheme("light"));
  document.querySelectorAll("[data-set-accent]").forEach((b) => b.addEventListener("click", () => applyTheme("dark", b.dataset.setAccent)));
  document.querySelectorAll("[data-ui-mode]").forEach((b) => b.addEventListener("click", () => applyUiMode(b.dataset.uiMode)));

  // QRIS zoom lightbox & GitHub Releases update checker
  const openQrisModal = () => $("qris-modal")?.classList.remove("hidden");
  const closeQrisModal = () => $("qris-modal")?.classList.add("hidden");
  $("btn-qris-zoom")?.addEventListener("click", openQrisModal);
  $("btn-qris-enlarge")?.addEventListener("click", openQrisModal);
  $("btn-qris-close")?.addEventListener("click", closeQrisModal);
  $("qris-modal")?.addEventListener("click", (e) => { if (e.target.id === "qris-modal") closeQrisModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeQrisModal(); });
  $("btn-check-update")?.addEventListener("click", runAppUpdateCheck);

  // Nav & Quick Actions
  document.querySelectorAll(".nav-btn, .bnav-btn[data-tab]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  $("btn-ob-pairing").addEventListener("click", () => switchTab("connection"));
  $("btn-hero-start").addEventListener("click", () => switchTab("connection"));
  $("btn-hero-stop").addEventListener("click", async () => { const r = await api("/api/bot/stop", { method: "POST", body: {} }); if (r.status) renderStatus(r.status); toast("Bot dihentikan."); });
  $("btn-hero-studio").addEventListener("click", () => switchTab("studio"));
  $("btn-goto-plugins").addEventListener("click", () => switchTab("plugins"));
  $("btn-notif-bell").addEventListener("click", () => { switchTab("overview"); loadAnalyticsAndNotifs(); });

  // Control Strip
  $("account-switcher").addEventListener("change", (e) => window.__selectAccount(e.target.value));
  $("cs-start").addEventListener("click", () => switchTab("connection"));
  $("cs-stop").addEventListener("click", async () => { const r = await api("/api/bot/stop", { method: "POST", body: {} }); if (r.status) renderStatus(r.status); toast("Bot dihentikan."); });
  $("cs-reconnect").addEventListener("click", async () => {
    const r = await api("/api/bot/restart", { method: "POST", body: { method: $("wa-method").value, phoneNumber: $("wa-phone").value.trim() } });
    if (r.status) renderStatus(r.status);
    toast(r.ok ? "Restart bot & menyambung ulang (sesi aman)..." : (r.status?.lastError || "Gagal restart."), !r.ok);
  });

  // Feature tiles
  $("ft-autoread").addEventListener("click", () => toggleFeatureFlag("autoRead"));
  $("ft-autotyping").addEventListener("click", () => toggleFeatureFlag("autoTyping"));
  $("ft-anticall").addEventListener("click", () => toggleFeatureFlag("antiCall"));
  $("ft-about")?.addEventListener("click", () => switchTab("about"));

  // Pairing method toggle
  document.querySelectorAll("[data-wa-method]").forEach((b) => b.addEventListener("click", () => setWaMethod(b.dataset.waMethod)));
  $("btn-wa-start").addEventListener("click", async () => {
    const btn = $("btn-wa-start");
    btn.disabled = true;
    try {
      const method = $("wa-method").value;
      const phoneNumber = $("wa-phone").value.trim();
      const r = await api("/api/bot/start", { method: "POST", body: { method, phoneNumber } });
      if (r.status) renderStatus(r.status);
      toast(r.ok ? (method === "qr" ? "Meminta QR Code WhatsApp..." : "Meminta kode pairing...") : (r.error || r.status?.lastError || "Cek nomor WA."), !r.ok);
    } catch (err) {
      toast(`Gagal memulai pairing: ${err?.message || err}`, true);
    } finally {
      btn.disabled = false;
    }
  });
  $("btn-wa-stop").addEventListener("click", async () => { const r = await api("/api/bot/stop", { method: "POST", body: {} }); if (r.status) renderStatus(r.status); toast("Bot dihentikan (sesi tetap tersimpan)."); });
  $("btn-wa-logout").addEventListener("click", () => {
    $("wa-logout-confirm")?.classList.remove("hidden");
  });
  $("btn-wa-logout-cancel")?.addEventListener("click", () => {
    $("wa-logout-confirm")?.classList.add("hidden");
  });
  $("btn-wa-logout-confirm")?.addEventListener("click", async () => {
    const confirmBtn = $("btn-wa-logout-confirm");
    confirmBtn.disabled = true;
    try {
      const r = await api("/api/bot/logout", { method: "POST", body: {} });
      $("wa-logout-confirm")?.classList.add("hidden");
      if (r.status) renderStatus(r.status);
      toast("Logout selesai & sesi WhatsApp dihapus.");
    } catch (err) {
      toast(`Gagal logout: ${err?.message || err}`, true);
    } finally {
      confirmBtn.disabled = false;
    }
  });
  $("btn-add-account").addEventListener("click", async () => { const r = await api("/api/accounts", { method: "POST", body: { label: $("new-account-label").value.trim() } }); $("new-account-label").value = ""; if (r.status) renderStatus(r.status); toast(r.ok ? "Akun ditambahkan." : (r.error || "Gagal."), !r.ok); });

  // Rest of forms & buttons
  $("btn-read-notifs").addEventListener("click", async () => { await api("/api/notifications/read", { method: "POST" }); loadAnalyticsAndNotifs(); });
  $("btn-clear-errors").addEventListener("click", async () => { await api("/api/analytics/clear-errors", { method: "POST" }); loadAnalyticsAndNotifs(); toast("Statistik error direset."); });
  $("quick-chips").addEventListener("click", (e) => { const btn = e.target.closest("button[data-cmd]"); if (!btn) return; $("cmd-input").value = btn.dataset.cmd; $("cmd-form").requestSubmit(); });
  $("cmd-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const command = $("cmd-input").value.trim(); if (!command) return;
    $("cmd-input").value = ""; pushWaBubble("out", command);
    try {
      const r = await api("/api/execute", { method: "POST", body: { command } });
      if (r.ok) pushWaBubble("in", [...(r.replies || []), ...(r.htmlCards?.length ? [`[${r.htmlCards.length} kartu HTML interaktif: ${r.htmlCards.map((c) => c.title).join(", ")}]`] : [])].join("\n") || "Selesai.", r.images || []);
      else pushWaBubble("in", `Error: ${r.error || "Gagal."}`, [], true);
      loadHistory();
    } catch (err) {
      pushWaBubble("in", `Error: ${err?.message || "Koneksi gagal."}`, [], true);
    }
  });
  $("inbox-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/inbox/reply", { method: "POST", body: { to: $("inbox-to").value, text: $("inbox-text").value } }); $("inbox-result").textContent = r.ok ? `Terkirim ke ${r.to}` : `Gagal: ${r.error}`; });

  $("plugin-search").addEventListener("input", () => { pluginLimit = 120; renderPlugins(); });
  $("plugin-cat").addEventListener("change", () => { pluginLimit = 120; renderPlugins(); });
  $("plugin-filter-bar").addEventListener("click", (e) => { const b = e.target.closest("button[data-pfilter]"); if (!b) return; pluginFilter = b.dataset.pfilter; pluginLimit = 120; document.querySelectorAll("#plugin-filter-bar .seg-btn").forEach((x) => x.classList.toggle("active", x === b)); renderPlugins(); });
  $("btn-plugins-more").addEventListener("click", () => { pluginLimit += 200; renderPlugins(); });
  $("btn-audit-plugins").addEventListener("click", runPluginAudit);
  $("btn-cat-on").addEventListener("click", async () => { const c = $("plugin-cat").value; if (!c) return toast("Pilih kategori dulu.", true); await api("/api/plugins/bulk-toggle", { method: "POST", body: { category: c, enabled: true } }); toast(`Kategori ${c} ON.`); loadPlugins(); });
  $("btn-cat-off").addEventListener("click", async () => { const c = $("plugin-cat").value; if (!c) return toast("Pilih kategori dulu.", true); await api("/api/plugins/bulk-toggle", { method: "POST", body: { category: c, enabled: false } }); toast(`Kategori ${c} OFF.`); loadPlugins(); });

  $("log-filter-bar").addEventListener("click", (e) => { const b = e.target.closest("button[data-lfilter]"); if (!b) return; logFilter = b.dataset.lfilter; document.querySelectorAll("#log-filter-bar .seg-btn").forEach((x) => x.classList.toggle("active", x === b)); renderLogs(); });
  $("log-search")?.addEventListener("input", (e) => { logSearchQuery = String(e.target.value || ""); renderLogs(); });
  $("btn-clear-logs").addEventListener("click", () => api("/api/logs/clear", { method: "POST" }));

  // Fallback UI listeners removed per CUYARA Pro spec

  $("pin-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/auth/unlock", { method: "POST", body: { pin: $("pin-input").value } }).catch(() => ({ ok: false })); if (r.ok) { $("pin-overlay").classList.add("hidden"); initData(); } else $("pin-error").textContent = r.error || "PIN salah."; });
  $("pin-cfg-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/auth/pin", { method: "POST", body: { currentPin: $("pin-cur").value, newPin: $("pin-new").value } }); $("pin-cfg-msg").textContent = r.ok ? (r.pinEnabled ? "PIN diperbarui." : "PIN dimatikan.") : (r.error || "Gagal."); loadAuditLog(); });
  $("antispam-cfg-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/antispam/config", { method: "POST", body: { enabled: $("as-enabled").checked, warnThreshold: Number($("as-warn").value) || 40, blockThreshold: Number($("as-block").value) || 70 } }); toast(r.ok ? "Konfigurasi anti-spam disimpan." : "Gagal.", !r.ok); });
  $("spam-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/antispam/test", { method: "POST", body: { text: $("spam-input").value } }); $("spam-result").textContent = `Skor Risiko: ${r.score}/100 (${String(r.risk || "low").toUpperCase()}) · Aksi: ${r.action}\nAlasan: ${(r.reasons || []).join(", ") || "Aman"}`; });
  $("wh-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/webhooks/upsert", { method: "POST", body: { name: $("wh-name").value, type: $("wh-type").value, url: $("wh-url").value } }); if (r.ok) { e.target.reset(); toast("Webhook ditambahkan."); } else toast(r.error || "Gagal.", true); loadWebhooks(); });
  $("btn-wh-test").addEventListener("click", async () => { const r = await api("/api/webhooks/test", { method: "POST" }); $("wh-test-msg").textContent = `Test alert terkirim ke ${r.sent || 0} webhook.`; });
  $("enc-backup-form").addEventListener("submit", async (e) => { e.preventDefault(); const scope = $("enc-scope").value; const r = await fetch("/api/backup/export-encrypted", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope, passphrase: $("enc-pass").value }) }); if (!r.ok) return toast("Gagal export backup.", true); const url = URL.createObjectURL(await r.blob()); const a = document.createElement("a"); a.href = url; a.download = `cuyara-backup-${scope}.cyrbak`; a.click(); URL.revokeObjectURL(url); toast("Backup .cyrbak diunduh."); loadAuditLog(); });
  $("restore-form").addEventListener("submit", async (e) => { e.preventDefault(); const f = $("restore-file").files?.[0]; if (!f) return; const rd = new FileReader(); rd.onload = async () => { const r = await api("/api/backup/restore", { method: "POST", body: { dataBase64: rd.result, passphrase: $("restore-pass").value } }); $("restore-msg").textContent = r.ok ? `Memulihkan ${r.restored || 0} file.` : (r.error || "Gagal."); toast(r.ok ? "Backup dipulihkan." : (r.error || "Gagal."), !r.ok); }; rd.readAsDataURL(f); });

  $("user-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/users", { method: "POST", body: { number: $("u-number").value, name: $("u-name").value, energi: $("u-energi").value ? Number($("u-energi").value) : undefined, isOwner: $("u-owner").checked, isPremium: $("u-prem").checked, isBanned: $("u-ban").checked } }); if (r.ok) { e.target.reset(); toast("User disimpan."); loadUsers(); } else toast(r.error || "Gagal.", true); });
  $("sewa-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/sewa", { method: "POST", body: { jid: $("sewa-jid").value, name: $("sewa-name").value, days: Number($("sewa-days").value) || 30 } }); toast(r.ok ? "Sewa diperbarui." : "Gagal.", !r.ok); e.target.reset(); loadGroups(); });
  $("btn-spintax-preview").addEventListener("click", async () => { const r = await api("/api/broadcast/spintax-preview", { method: "POST", body: { text: $("bc-text").value, count: 4 } }); $("spintax-preview").classList.remove("hidden"); $("spintax-preview").textContent = (r.samples || []).map((s, i) => `${i + 1}. ${s}`).join("\n"); });
  $("btn-bc-start").addEventListener("click", async () => { const r = await api("/api/broadcast/start", { method: "POST", body: { targets: $("bc-targets").value.split(",").map((s) => s.trim()).filter(Boolean), text: $("bc-text").value.trim(), useSpintax: true } }); $("bc-status").textContent = r.ok ? `Status ${r.status}` : `Error: ${r.error}`; });
  $("btn-bc-pause").addEventListener("click", () => api("/api/broadcast/control", { method: "POST", body: { action: "pause" } }));
  $("btn-bc-resume").addEventListener("click", () => api("/api/broadcast/control", { method: "POST", body: { action: "resume" } }));
  $("btn-bc-cancel").addEventListener("click", () => api("/api/broadcast/control", { method: "POST", body: { action: "cancel" } }));
  $("btn-bc-clear-cp").addEventListener("click", async () => { await api("/api/broadcast/checkpoint/clear", { method: "POST" }); loadBroadcast(); toast("Checkpoint dihapus."); });
  $("ar-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/autoreply/upsert", { method: "POST", body: { trigger: $("ar-trigger").value, matchType: $("ar-match").value, scope: $("ar-scope").value, reply: $("ar-reply").value } }); if (r.ok) { e.target.reset(); toast("Auto-reply disimpan."); loadAutoReplies(); } else toast(r.error || "Gagal.", true); });
  $("settings-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/settings", { method: "POST", body: { botName: $("set-bot-name").value, ownerName: $("set-owner-name").value, mode: $("set-mode").value, prefix: $("set-prefix").value, autoRead: $("set-autoread").checked, autoTyping: $("set-autotyping").checked, antiCall: $("set-anticall").checked } }); if (r.status) renderStatus(r.status); toast("Pengaturan disimpan."); });
  $("alerts-form").addEventListener("submit", async (e) => { e.preventDefault(); const r = await api("/api/analytics/alerts", { method: "POST", body: { enabled: $("al-enabled").checked, maxRamMb: Number($("al-ram").value) || 850, errorStreak: Number($("al-streak").value) || 3 } }); toast(r.ok ? "Aturan alert disimpan." : "Gagal.", !r.ok); });

  try { const auth = await fetch("/api/auth/state", { credentials: "same-origin" }).then((r) => r.json()); if (auth.pinEnabled && !auth.unlocked) { $("pin-overlay").classList.remove("hidden"); return; } } catch {}
  initData();
}

async function initData() {
  try {
    renderStatus(await api("/api/status", { headers: { "X-Cuyara-Refresh": "1" } }));
    await loadAnalyticsAndNotifs();
    connectStream();
  } catch {
    toast("Gagal memuat status awal.", true);
  }
}

boot();
