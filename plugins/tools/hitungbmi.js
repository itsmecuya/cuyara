/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungbmi",
  alias: [],
  category: "tools",
  description: "Hitung Body Mass Index (BMI) dan kisaran berat badan ideal",
  usage: ".hitungbmi <berat_kg> <tinggi_cm>",
  example: ".hitungbmi 65 172",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [w, h] = (m.text || "").trim().split(/\s+/).map(Number);
  if (!w || !h) return m.reply("✦ 「 🩺 *KALKULATOR BMI* 」\n\n✧ Format: *.hitungbmi <berat_kg> <tinggi_cm>*\n✧ Contoh: *.hitungbmi 65 172*");
  const hm = h / 100;
  const bmi = w / (hm * hm);
  const kat = bmi < 18.5 ? "Kurus" : bmi < 25 ? "Ideal / Normal" : bmi < 30 ? "Kelebihan Berat" : "Obesitas";
  const minIdeal = (18.5 * hm * hm).toFixed(1);
  const maxIdeal = (24.9 * hm * hm).toFixed(1);
  return m.reply(`✦ 「 🩺 *HASIL BMI* 」\n\n✧ BMI          : *${bmi.toFixed(1)}*\n✧ Kategori     : *${kat}*\n✧ Berat Ideal  : ${minIdeal} – ${maxIdeal} kg`);
}
export default { config: pluginConfig, handler };
