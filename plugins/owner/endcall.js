/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "endcall",
  alias: ["tutuptelepon", "stopcall"],
  category: "owner",
  description: "Memutus panggilan aktif dari .callmp3 secara paksa",
  usage: ".endcall",
  example: ".endcall",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

async function handler(m) {
  if (!m.isOwner) return m.reply("❌ Khusus owner.");

  if (!global.activeCall) {
    return m.reply("⚠️ Tidak ada panggilan yang sedang aktif saat ini.");
  }

  try {
    const active = global.activeCall;
    if (typeof active.terminate === "function") {
      active.terminate();
    } else if (typeof active.end === "function") {
      active.end();
    } else if (typeof active.close === "function") {
      active.close();
    }

    if (typeof global.activeCallCleanup === "function") {
      global.activeCallCleanup();
    } else {
      global.activeCall = null;
    }

    await m.reply("✅ Panggilan berhasil diputus secara paksa via chat!");
    console.log("[ENDCALL] Panggilan diputus manual oleh owner via chat.");
  } catch (e) {
    console.error("[ENDCALL] Error:", e);
    return m.reply(`❌ Gagal memutus panggilan: ${e?.message || e}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
