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
  name: "sakuracard",
  alias: [],
  category: "maker",
  description: 'Kartu teks tema Sakura Elysia',
  usage: '.sakuracard <teks> | [subteks]',
  example: '.sakuracard <teks> | [subteks]',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const raw = String(m.text || "").trim();
  if (!raw) return m.reply("Masukkan teks!\nContoh: `.sakuracard CUYARA Assistant | by @ITSME.CUYA`");
  const [title, subtitle] = raw.split("|").map(s => s.trim());
  await m.react?.("🎨").catch(() => {});
  const buf = await renderStyledCard({
    title: title || "ELYSIA",
    subtitle: subtitle || "",
    badge: 'SAKURA CARD',
    bg1: '#2a1026', bg2: '#120714', accent: '#f9a8d4', accent2: '#ec4899',
  });
  await sock.sendMessage(m.chat, { image: buf, caption: `🎨 *SAKURA CARD*` }, { quoted: m });
  await m.react?.("✅").catch(() => {});

}

export { pluginConfig as config, handler };
