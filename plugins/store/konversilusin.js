/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "konversilusin",
  alias: [],
  category: "store",
  description: "Konversi satuan grosir (lusin, kodi, gros, rim) ke buah/pcs",
  usage: ".konversilusin <jumlah> <lusin|kodi|gros|rim>",
  example: ".konversilusin 5 kodi",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [nRaw, unitRaw] = (m.text || "").trim().split(/\s+/);
  const n = parseFloat(nRaw);
  const unit = (unitRaw || "").toLowerCase();
  const map = { lusin: 12, kodi: 20, gros: 144, gross: 144, rim: 500 };
  if (!n || !map[unit]) {
    return m.reply("✦ 「 📐 *KONVERSI SATUAN GROSIR* 」\n\n✧ Format: *.konversilusin <jumlah> <lusin|kodi|gros|rim>*\n✧ Contoh: *.konversilusin 5 kodi*");
  }
  const pcs = n * map[unit];
  return m.reply(`✦ 「 📐 *HASIL KONVERSI* 」\n\n✧ *${n} ${unit}* = *${pcs.toLocaleString("id-ID")} pcs/lembar*`);
}
export default { config: pluginConfig, handler };
