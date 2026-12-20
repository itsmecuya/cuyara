/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "konversisuhu",
  alias: ["suhu"],
  category: "tools",
  description: "Konversi suhu antara Celcius (C), Fahrenheit (F), Kelvin (K), Reamur (R)",
  usage: ".konversisuhu <angka> <C|F|K|R>",
  example: ".konversisuhu 36.5 C",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [valRaw, unitRaw] = (m.text || "").trim().split(/\s+/);
  const v = parseFloat(valRaw);
  const u = (unitRaw || "C").toUpperCase();
  if (isNaN(v) || !["C", "F", "K", "R"].includes(u)) return m.reply("✦ 「 🌡️ *KONVERSI SUHU* 」\n\n✧ Format: *.konversisuhu <angka> <C|F|K|R>*");
  let c = v;
  if (u === "F") c = (v - 32) * 5 / 9;
  else if (u === "K") c = v - 273.15;
  else if (u === "R") c = v * 5 / 4;
  return m.reply(
    `✦ 「 🌡️ *HASIL KONVERSI SUHU* 」\n\n` +
    `✧ Celcius    : *${c.toFixed(2)} °C*\n` +
    `✧ Fahrenheit : *${(c * 9 / 5 + 32).toFixed(2)} °F*\n` +
    `✧ Kelvin     : *${(c + 273.15).toFixed(2)} K*\n` +
    `✧ Reamur     : *${(c * 4 / 5).toFixed(2)} °R*`
  );
}
export default { config: pluginConfig, handler };
