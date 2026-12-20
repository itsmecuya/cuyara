/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungomset",
  alias: [],
  category: "store",
  description: "Pecah target omset bulanan jadi target harian, mingguan, dan unit terjual",
  usage: ".hitungomset <target_bulanan> <harga_produk>",
  example: ".hitungomset 10000000 50000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [target, harga] = (m.text || "").trim().split(/\s+/).map(Number);
  if (!target || !harga || target <= 0 || harga <= 0) {
    return m.reply("✦ 「 🎯 *TARGET OMSET* 」\n\n✧ Format: *.hitungomset <target_bulanan> <harga_produk>*\n✧ Contoh: *.hitungomset 10000000 50000*");
  }
  const unitBulan = Math.ceil(target / harga);
  const unitHari = Math.ceil(unitBulan / 30);
  return m.reply(
    `✦ 「 🎯 *BREAKDOWN TARGET OMSET* 」\n\n` +
    `✧ Target/Bulan : Rp ${target.toLocaleString("id-ID")}\n` +
    `✧ Target/Minggu: Rp ${Math.round(target / 4).toLocaleString("id-ID")}\n` +
    `✧ Target/Hari  : Rp ${Math.round(target / 30).toLocaleString("id-ID")}\n` +
    `✧ Jual/Bulan   : *${unitBulan} pcs*\n` +
    `✧ Jual/Hari    : *${unitHari} pcs/hari*`
  );
}
export default { config: pluginConfig, handler };
