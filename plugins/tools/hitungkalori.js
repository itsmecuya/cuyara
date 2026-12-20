/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungkalori",
  alias: ["bmr"],
  category: "tools",
  description: "Estimasi kebutuhan kalori harian (BMR & TDEE)",
  usage: ".hitungkalori <L|P> <berat_kg> <tinggi_cm> <umur>",
  example: ".hitungkalori L 65 172 22",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [gRaw, wRaw, hRaw, aRaw] = (m.text || "").trim().split(/\s+/);
  const g = (gRaw || "").toUpperCase();
  const w = parseFloat(wRaw), h = parseFloat(hRaw), a = parseFloat(aRaw);
  if (!["L", "P"].includes(g) || !w || !h || !a) {
    return m.reply("✦ 「 🔥 *KALKULATOR KALORI* 」\n\n✧ Format: *.hitungkalori <L|P> <berat_kg> <tinggi_cm> <umur>*");
  }
  const bmr = 10 * w + 6.25 * h - 5 * a + (g === "L" ? 5 : -161);
  return m.reply(
    `✦ 「 🔥 *ESTIMASI KALORI HARIAN* 」\n\n` +
    `✧ BMR (Istirahat) : *${Math.round(bmr)} kkal*\n` +
    `✧ Aktivitas Ringan: *${Math.round(bmr * 1.375)} kkal/hari*\n` +
    `✧ Aktivitas Sedang: *${Math.round(bmr * 1.55)} kkal/hari*\n` +
    `✧ Aktivitas Berat : *${Math.round(bmr * 1.725)} kkal/hari*`
  );
}
export default { config: pluginConfig, handler };
