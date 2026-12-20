/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getRpStats, getRpTitle, resolveRpTarget } from "../../src/lib/features/elysia-roleplay.js";

const pluginConfig = {
  name: "rpprofile",
  alias: ["rpcard", "rpstatus"],
  category: "roleplay",
  description: "Lihat kartu profil Roleplay, mood, dan poin affection kamu",
  usage: ".rpprofile [@user]",
  example: ".rpprofile",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

async function handler(m) {
  const target = resolveRpTarget(m) || m.sender;
  const stats = getRpStats(target);
  const title = getRpTitle(stats.affection);
  const topActs = Object.entries(stats.counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([k, v]) => `\`${k}\` (${v}x)`)
    .join(", ") || "-";

  await m.reply(
    `╭─❖「 🎭 *ROLEPLAY PROFILE* 」\n` +
      `│ 👤 User      : @${String(target).split("@")[0]}\n` +
      `│ 🏷️ Gelar     : *${title}*\n` +
      `│ 💭 Mood      : ${stats.mood}\n` +
      `├───〔 *INTERAKSI* 〕\n` +
      `│ 💖 Affection : *${stats.affection}* poin\n` +
      `│ 📤 Aksi Kirim: *${stats.given}x*\n` +
      `│ 📥 Diterima  : *${stats.received}x*\n` +
      `│ ⭐ Favorit   : ${topActs}\n` +
      `╰─────────────────────❖\n` +
      `_Ubah mood dengan \`${m.prefix}rpmood <mood baru>\`._`,
    { mentions: [target] }
  );
}

export { pluginConfig as config, handler };
