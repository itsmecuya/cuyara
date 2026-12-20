/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from "axios";
const pluginConfig = {
  name: "sfwhusbando",
  alias: [],
  category: "anime",
  description: 'Ambil gambar/GIF anime SFW kategori husbando',
  usage: '.sfwhusbando',
  example: '.sfwhusbando',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  await m.react?.("🍥").catch(() => {});
  try {
    const { data } = await axios.get('https://nekos.best/api/v2/husbando', { timeout: 12000 });
    const url = data?.results?.[0]?.url;
    if (!url) throw new Error("Media tidak ditemukan.");
    await sock.sendMessage(m.chat, { image: { url }, caption: "🍥 *Anime SFW — Husbando*" }, { quoted: m });
  } catch (e) {
    await m.reply("❌ Gagal memuat gambar anime: " + e.message);
  }

}

export { pluginConfig as config, handler };
