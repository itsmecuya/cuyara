/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buatvoucher",
  alias: [],
  category: "store",
  description: "Generate kode voucher promo acak untuk toko",
  usage: ".buatvoucher [prefix] [jumlah]",
  example: ".buatvoucher ELYSIA 5",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [prefRaw, countRaw] = (m.text || "").trim().split(/\s+/);
  const pref = (prefRaw || "PROMO").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const count = Math.min(15, Math.max(1, parseInt(countRaw) || 5));
  const codes = Array.from({ length: count }, () => `${pref}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`);
  return m.reply(`✦ 「 🎟️ *KODE VOUCHER (${count})* 」\n\n` + codes.map((c, i) => `✧ ${i + 1}. \`${c}\``).join("\n"));
}
export default { config: pluginConfig, handler };
