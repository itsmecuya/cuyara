/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungbep",
  alias: ["bep"],
  category: "store",
  description: "Hitung Break Even Point (titik balik modal) dalam unit dan rupiah",
  usage: ".hitungbep <biaya_tetap> <harga_jual> <biaya_variabel>",
  example: ".hitungbep 5000000 50000 30000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [fc, price, vc] = (m.text || "").trim().split(/\s+/).map(Number);
  if (!fc || !price || isNaN(vc) || price <= vc) {
    return m.reply("✦ 「 📊 *KALKULATOR BEP* 」\n\n✧ Format: *.hitungbep <biaya_tetap> <harga_jual> <biaya_variabel>*\n✧ Contoh: *.hitungbep 5000000 50000 30000*");
  }
  const bepUnit = Math.ceil(fc / (price - vc));
  const bepRp = bepUnit * price;
  return m.reply(
    `✦ 「 📊 *BREAK EVEN POINT (BEP)* 」\n\n` +
    `✧ Margin/Unit : Rp ${(price - vc).toLocaleString("id-ID")}\n` +
    `✧ BEP Unit    : *${bepUnit.toLocaleString("id-ID")} unit*\n` +
    `✧ BEP Omset   : *Rp ${bepRp.toLocaleString("id-ID")}*`
  );
}
export default { config: pluginConfig, handler };
