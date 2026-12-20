/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "konversikecepatan",
  alias: [],
  category: "tools",
  description: "Konversi kecepatan (kmh, ms, mph, knot)",
  usage: ".konversikecepatan <angka> <kmh|ms|mph|knot>",
  example: ".konversikecepatan 100 kmh",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [vRaw, uRaw] = (m.text || "").trim().split(/\s+/);
  const v = parseFloat(vRaw);
  const u = (uRaw || "").toLowerCase();
  const toMs = { kmh: 1 / 3.6, ms: 1, mph: 0.44704, knot: 0.514444 };
  if (isNaN(v) || !toMs[u]) return m.reply("✦ 「 🏎️ *KONVERSI KECEPATAN* 」\n\n✧ Format: *.konversikecepatan <angka> <kmh|ms|mph|knot>*");
  const ms = v * toMs[u];
  return m.reply(
    `✦ 「 🏎️ *KONVERSI KECEPATAN* 」\n\n` +
    `✧ km/jam : ${(ms * 3.6).toFixed(2)}\n` +
    `✧ m/s    : ${ms.toFixed(2)}\n` +
    `✧ mph    : ${(ms / 0.44704).toFixed(2)}\n` +
    `✧ knot   : ${(ms / 0.514444).toFixed(2)}`
  );
}
export default { config: pluginConfig, handler };
