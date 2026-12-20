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
  name: "sfwshinobu",
  alias: [],
  category: "anime",
  description: 'Ambil gambar/GIF anime SFW kategori shinobu',
  usage: '.sfwshinobu',
  example: '.sfwshinobu',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  await m.react?.("🍥").catch(() => {});
  try {
    const { data } = await axios.get('https://api.waifu.pics/sfw/shinobu', { timeout: 12000 });
    const url = data?.url;
    if (!url) throw new Error("Media tidak ditemukan.");
    await sock.sendMessage(m.chat, { image: { url }, caption: "🍥 *Anime SFW — Shinobu*" }, { quoted: m });
  } catch (e) {
    await m.reply("❌ Gagal memuat gambar anime: " + e.message);
  }

}

export { pluginConfig as config, handler };
