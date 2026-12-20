/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungmargin",
  alias: ["margin"],
  category: "store",
  description: "Hitung profit, margin (%), dan markup (%) dari harga modal & jual",
  usage: ".hitungmargin <modal> <jual>",
  example: ".hitungmargin 50000 75000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const parts = (m.text || "").trim().split(/\s+/);
  const modal = parseFloat(parts[0]), jual = parseFloat(parts[1]);
  if (!modal || !jual || modal <= 0 || jual <= 0) {
    return m.reply("✦ 「 🛒 *HITUNG MARGIN* 」\n\n✧ Format: *.hitungmargin <modal> <harga_jual>*\n✧ Contoh: *.hitungmargin 50000 75000*");
  }
  const profit = jual - modal;
  const margin = (profit / jual) * 100;
  const markup = (profit / modal) * 100;
  return m.reply(
    `✦ 「 🛒 *HASIL KALKULASI MARGIN* 」\n\n` +
    `✧ Harga Modal : Rp ${modal.toLocaleString("id-ID")}\n` +
    `✧ Harga Jual  : Rp ${jual.toLocaleString("id-ID")}\n` +
    `✧ Profit      : Rp ${profit.toLocaleString("id-ID")}\n` +
    `✧ Margin      : *${margin.toFixed(2)}%*\n` +
    `✧ Markup      : *${markup.toFixed(2)}%*`
  );
}
export default { config: pluginConfig, handler };
