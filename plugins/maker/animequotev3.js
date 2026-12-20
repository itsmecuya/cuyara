/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { renderStyledCard } from "../../src/lib/features/elysia-cardmaker.js";
const pluginConfig = {
  name: "animequotev3",
  alias: [],
  category: "maker",
  description: 'Kartu kutipan gaya Anime',
  usage: '.animequote <teks> | [subteks]',
  example: '.animequote <teks> | [subteks]',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const raw = String(m.text || "").trim();
  if (!raw) return m.reply("Masukkan teks!\nContoh: `.animequote CUYARA Assistant | by @ITSME.CUYA`");
  const [title, subtitle] = raw.split("|").map(s => s.trim());
  await m.react?.("🎨").catch(() => {});
  const buf = await renderStyledCard({
    title: title || "ELYSIA",
    subtitle: subtitle || "",
    badge: 'ANIME QUOTE',
    bg1: '#211030', bg2: '#0e0717', accent: '#f472b6', accent2: '#c084fc',
  });
  await sock.sendMessage(m.chat, { image: buf, caption: `🎨 *ANIME QUOTE*` }, { quoted: m });
  await m.react?.("✅").catch(() => {});

}

export { pluginConfig as config, handler };
