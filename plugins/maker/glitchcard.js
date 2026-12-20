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
  name: "glitchcard",
  alias: [],
  category: "maker",
  description: 'Kartu teks gaya Glitch RGB',
  usage: '.glitchcard <teks> | [subteks]',
  example: '.glitchcard <teks> | [subteks]',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const raw = String(m.text || "").trim();
  if (!raw) return m.reply("Masukkan teks!\nContoh: `.glitchcard CUYARA Assistant | by @ITSME.CUYA`");
  const [title, subtitle] = raw.split("|").map(s => s.trim());
  await m.react?.("🎨").catch(() => {});
  const buf = await renderStyledCard({
    title: title || "ELYSIA",
    subtitle: subtitle || "",
    badge: 'GLITCH ART',
    bg1: '#14081f', bg2: '#09040f', accent: '#22d3ee', accent2: '#f43f5e',
  });
  await sock.sendMessage(m.chat, { image: buf, caption: `🎨 *GLITCH ART*` }, { quoted: m });
  await m.react?.("✅").catch(() => {});

}

export { pluginConfig as config, handler };
