/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungreseller",
  alias: [],
  category: "store",
  description: "Rekomendasi harga Dropship, Reseller, dan Ecer dari harga modal",
  usage: ".hitungreseller <modal>",
  example: ".hitungreseller 40000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const modal = parseFloat((m.text || "").trim());
  if (!modal || modal <= 0) {
    return m.reply("✦ 「 📦 *PRICING RESELLER* 」\n\n✧ Format: *.hitungreseller <harga_modal>*\n✧ Contoh: *.hitungreseller 40000*");
  }
  const grosir = Math.round(modal * 1.15);
  const reseller = Math.round(modal * 1.25);
  const dropship = Math.round(modal * 1.35);
  const ecer = Math.round(modal * 1.55);
  return m.reply(
    `✦ 「 📦 *SKEMA HARGA JUAL* 」\n\n` +
    `✧ Modal Awal      : Rp ${modal.toLocaleString("id-ID")}\n` +
    `✧ Grosir (+15%)   : *Rp ${grosir.toLocaleString("id-ID")}*\n` +
    `✧ Reseller (+25%) : *Rp ${reseller.toLocaleString("id-ID")}*\n` +
    `✧ Dropship (+35%) : *Rp ${dropship.toLocaleString("id-ID")}*\n` +
    `✧ Eceran (+55%)   : *Rp ${ecer.toLocaleString("id-ID")}*`
  );
}
export default { config: pluginConfig, handler };
