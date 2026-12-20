/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungfee",
  alias: [],
  category: "store",
  description: "Hitung potongan fee admin marketplace/QRIS dan harga jual agar terima bersih",
  usage: ".hitungfee <harga> <fee%>",
  example: ".hitungfee 100000 6.5",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [harga, fee] = (m.text || "").trim().split(/\s+/).map(Number);
  if (!harga || isNaN(fee) || fee < 0 || fee >= 100) {
    return m.reply("✦ 「 💸 *KALKULATOR FEE ADMIN* 」\n\n✧ Format: *.hitungfee <harga> <fee%>*\n✧ Contoh: *.hitungfee 100000 6.5*");
  }
  const pot = Math.round(harga * (fee / 100));
  const bersih = harga - pot;
  const saranJual = Math.ceil(harga / (1 - fee / 100));
  return m.reply(
    `✦ 「 💸 *POTONGAN FEE ${fee}%* 」\n\n` +
    `✧ Harga Jual   : Rp ${harga.toLocaleString("id-ID")}\n` +
    `✧ Potongan Fee : Rp ${pot.toLocaleString("id-ID")}\n` +
    `✧ Terima Bersih: *Rp ${bersih.toLocaleString("id-ID")}*\n` +
    `✧ Saran Harga* : *Rp ${saranJual.toLocaleString("id-ID")}* (agar terima bersih Rp ${harga.toLocaleString("id-ID")})`
  );
}
export default { config: pluginConfig, handler };
