/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungroi",
  alias: ["roi"],
  category: "store",
  description: "Hitung Return on Investment (ROI) dari modal dan hasil kembali",
  usage: ".hitungroi <modal> <hasil_kembali>",
  example: ".hitungroi 1000000 1450000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [modal, hasil] = (m.text || "").trim().split(/\s+/).map(Number);
  if (!modal || isNaN(hasil) || modal <= 0) {
    return m.reply("✦ 「 📈 *KALKULATOR ROI* 」\n\n✧ Format: *.hitungroi <modal> <hasil_kembali>*\n✧ Contoh: *.hitungroi 1000000 1450000*");
  }
  const net = hasil - modal;
  const roi = (net / modal) * 100;
  return m.reply(
    `✦ 「 📈 *RETURN ON INVESTMENT* 」\n\n` +
    `✧ Modal Awal : Rp ${modal.toLocaleString("id-ID")}\n` +
    `✧ Hasil      : Rp ${hasil.toLocaleString("id-ID")}\n` +
    `✧ Laba/Rugi  : ${net >= 0 ? "+" : ""}Rp ${net.toLocaleString("id-ID")}\n` +
    `✧ ROI        : *${roi >= 0 ? "+" : ""}${roi.toFixed(2)}%*`
  );
}
export default { config: pluginConfig, handler };
