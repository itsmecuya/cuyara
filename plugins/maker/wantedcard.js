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
  name: "wantedcard",
  alias: [],
  category: "maker",
  description: 'Poster buronan Wanted teks',
  usage: '.wantedcard <teks> | [subteks]',
  example: '.wantedcard <teks> | [subteks]',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const raw = String(m.text || "").trim();
  if (!raw) return m.reply("Masukkan teks!\nContoh: `.wantedcard CUYARA Assistant | by @ITSME.CUYA`");
  const [title, subtitle] = raw.split("|").map(s => s.trim());
  await m.react?.("🎨").catch(() => {});
  const buf = await renderStyledCard({
    title: title || "ELYSIA",
    subtitle: subtitle || "",
    badge: 'WANTED',
    bg1: '#29180d', bg2: '#120a05', accent: '#f59e0b', accent2: '#b45309',
  });
  await sock.sendMessage(m.chat, { image: buf, caption: `🎨 *WANTED*` }, { quoted: m });
  await m.react?.("✅").catch(() => {});

}

export { pluginConfig as config, handler };
