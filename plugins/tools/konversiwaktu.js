/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "konversiwaktu",
  alias: [],
  category: "tools",
  description: "Konversi satuan waktu (detik, menit, jam, hari, minggu)",
  usage: ".konversiwaktu <angka> <detik|menit|jam|hari|minggu>",
  example: ".konversiwaktu 72 jam",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [vRaw, uRaw] = (m.text || "").trim().split(/\s+/);
  const v = parseFloat(vRaw);
  const u = (uRaw || "").toLowerCase();
  const toSec = { detik: 1, menit: 60, jam: 3600, hari: 86400, minggu: 604800 };
  if (isNaN(v) || !toSec[u]) return m.reply("✦ 「 ⏱️ *KONVERSI WAKTU* 」\n\n✧ Format: *.konversiwaktu <angka> <detik|menit|jam|hari|minggu>*");
  const sec = v * toSec[u];
  return m.reply(
    `✦ 「 ⏱️ *KONVERSI WAKTU (${v} ${u})* 」\n\n` +
    `✧ Detik  : ${sec.toLocaleString("id-ID")}\n` +
    `✧ Menit  : ${(sec / 60).toFixed(2)}\n` +
    `✧ Jam    : ${(sec / 3600).toFixed(2)}\n` +
    `✧ Hari   : ${(sec / 86400).toFixed(3)}`
  );
}
export default { config: pluginConfig, handler };
