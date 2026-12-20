/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import config from "../../config.js";

const META_AI = "867051314767696@bot";

const pluginConfig = {
  name: "addai",
  alias: ["delai"],
  category: "ai",
  description: "Tambah atau keluarkan Meta AI di dalam grup",
  usage: ".addai atau .delai",
  example: ".addai",
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: false,
  isAdmin: true,
  isBotAdmin: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

async function handler(m, { sock, command }) {
  const cmd = String(command || m.command || "addai").toLowerCase();
  const add = cmd === "addai";
  const botAdminMsg =
    config.messages?.botAdmin ||
    "❌ Bot harus menjadi admin grup untuk melakukan aksi ini!";

  if (!add && !m.isBotAdmin) {
    return m.reply(botAdminMsg);
  }

  await m.react("⏳").catch(() => {});
  try {
    await sock.groupParticipantsUpdate(
      m.chat,
      [META_AI],
      add ? "add" : "remove",
    );
    await m.react("✅").catch(() => {});
    return m.reply(
      add
        ? "✅ Sukses menambahkan Meta AI ke grup."
        : "✅ Sukses mengeluarkan Meta AI dari grup.",
    );
  } catch (e) {
    console.error("[addai]", e);
    await m.react("❌").catch(() => {});
    const msg = String(e?.message || e);
    if (/not-authorized|forbidden|403/i.test(msg)) {
      return m.reply(
        add
          ? '❌ Gagal: bot tidak punya izin menambah anggota. Jadikan bot admin dulu, atau aktifkan izin "semua anggota boleh tambah anggota" di pengaturan grup.'
          : botAdminMsg,
      );
    }
    return m.reply(`❌ Gagal ${add ? "menambahkan" : "mengeluarkan"} Meta AI: ${msg}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
