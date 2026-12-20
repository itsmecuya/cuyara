/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getVercelToken, vercelRequest, sanitizeProjectName, missingTokenReply } from "../../src/lib/features/elysia-vercel.js";

const pluginConfig = {
  name: "vdelete",
  alias: ["verceldelete", "vdel"],
  category: "vercel",
  description: "Hapus proyek dari akun Vercel kamu",
  usage: ".vdelete <nama-proyek>",
  example: ".vdelete web-lama",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

async function handler(m) {
  const token = getVercelToken(m.sender);
  if (!token) return m.reply(missingTokenReply(m.prefix));

  const proj = sanitizeProjectName(m.text);
  if (!proj) {
    return m.reply(`🗑️ Masukkan nama proyek Vercel yang ingin dihapus!\n> Contoh: \`${m.prefix}vdelete web-lama\``);
  }

  await m.react("🕕");
  try {
    await vercelRequest(token, "DELETE", `/v9/projects/${encodeURIComponent(proj)}`);
    await m.react("✅");
    await m.reply(`🗑️ Proyek Vercel *${proj}* berhasil dihapus permanen.`);
  } catch (err) {
    await m.react("❌");
    await m.reply(`❌ Gagal menghapus proyek *${proj}*: ${err.message}`);
  }
}

export { pluginConfig as config, handler };
