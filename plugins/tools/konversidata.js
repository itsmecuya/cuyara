/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "konversidata",
  alias: [],
  category: "tools",
  description: "Konversi ukuran file/data digital (B, KB, MB, GB, TB)",
  usage: ".konversidata <angka> <B|KB|MB|GB|TB>",
  example: ".konversidata 2.5 GB",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [vRaw, uRaw] = (m.text || "").trim().split(/\s+/);
  const v = parseFloat(vRaw);
  const u = (uRaw || "").toUpperCase();
  const p = { B: 0, KB: 1, MB: 2, GB: 3, TB: 4 };
  if (isNaN(v) || p[u] === undefined) return m.reply("✦ 「 💾 *KONVERSI DATA* 」\n\n✧ Format: *.konversidata <angka> <B|KB|MB|GB|TB>*");
  const bytes = v * Math.pow(1024, p[u]);
  return m.reply(
    `✦ 「 💾 *KONVERSI DATA (${v} ${u})* 」\n\n` +
    `✧ KB : ${(bytes / 1024).toFixed(2)}\n` +
    `✧ MB : ${(bytes / 1024 ** 2).toFixed(4)}\n` +
    `✧ GB : ${(bytes / 1024 ** 3).toFixed(5)}\n` +
    `✧ TB : ${(bytes / 1024 ** 4).toFixed(6)}`
  );
}
export default { config: pluginConfig, handler };
