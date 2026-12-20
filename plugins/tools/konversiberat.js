/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "konversiberat",
  alias: [],
  category: "tools",
  description: "Konversi satuan berat (ton, kg, g, mg, lb, oz)",
  usage: ".konversiberat <angka> <satuan>",
  example: ".konversiberat 70 kg",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [vRaw, uRaw] = (m.text || "").trim().split(/\s+/);
  const v = parseFloat(vRaw);
  const u = (uRaw || "").toLowerCase();
  const toKg = { ton: 1000, kg: 1, g: 0.001, mg: 1e-6, lb: 0.453592, oz: 0.0283495 };
  if (isNaN(v) || !toKg[u]) return m.reply("✦ 「 ⚖️ *KONVERSI BERAT* 」\n\n✧ Format: *.konversiberat <angka> <ton|kg|g|mg|lb|oz>*");
  const kg = v * toKg[u];
  return m.reply(
    `✦ 「 ⚖️ *KONVERSI BERAT (${v} ${u})* 」\n\n` +
    `✧ kg : ${kg.toFixed(4)}\n` +
    `✧ g  : ${(kg * 1000).toFixed(2)}\n` +
    `✧ lb : ${(kg / 0.453592).toFixed(3)}\n` +
    `✧ oz : ${(kg / 0.0283495).toFixed(3)}`
  );
}
export default { config: pluginConfig, handler };
