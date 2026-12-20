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
  name: "icecard",
  alias: [],
  category: "maker",
  description: 'Kartu teks gaya Es Kristal Biru',
  usage: '.icecard <teks> | [subteks]',
  example: '.icecard <teks> | [subteks]',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const raw = String(m.text || "").trim();
  if (!raw) return m.reply("Masukkan teks!\nContoh: `.icecard CUYARA Assistant | by @ITSME.CUYA`");
  const [title, subtitle] = raw.split("|").map(s => s.trim());
  await m.react?.("🎨").catch(() => {});
  const buf = await renderStyledCard({
    title: title || "ELYSIA",
    subtitle: subtitle || "",
    badge: 'FROST ICE',
    bg1: '#091c2b', bg2: '#040d17', accent: '#7dd3fc', accent2: '#38bdf8',
  });
  await sock.sendMessage(m.chat, { image: buf, caption: `🎨 *FROST ICE*` }, { quoted: m });
  await m.react?.("✅").catch(() => {});

}

export { pluginConfig as config, handler };
