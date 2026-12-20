/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "konversipanjang",
  alias: [],
  category: "tools",
  description: "Konversi satuan panjang (km, m, cm, mm, inch, ft, mile)",
  usage: ".konversipanjang <angka> <satuan>",
  example: ".konversipanjang 5 km",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [vRaw, uRaw] = (m.text || "").trim().split(/\s+/);
  const v = parseFloat(vRaw);
  const u = (uRaw || "").toLowerCase();
  const toM = { km: 1000, m: 1, cm: 0.01, mm: 0.001, inch: 0.0254, ft: 0.3048, mile: 1609.344 };
  if (isNaN(v) || !toM[u]) return m.reply("✦ 「 📏 *KONVERSI PANJANG* 」\n\n✧ Format: *.konversipanjang <angka> <km|m|cm|mm|inch|ft|mile>*");
  const meters = v * toM[u];
  return m.reply(
    `✦ 「 📏 *KONVERSI PANJANG (${v} ${u})* 」\n\n` +
    `✧ km   : ${(meters / 1000).toFixed(4)}\n` +
    `✧ m    : ${meters.toFixed(4)}\n` +
    `✧ cm   : ${(meters * 100).toFixed(2)}\n` +
    `✧ ft   : ${(meters / 0.3048).toFixed(4)}\n` +
    `✧ mile : ${(meters / 1609.344).toFixed(4)}`
  );
}
export default { config: pluginConfig, handler };
