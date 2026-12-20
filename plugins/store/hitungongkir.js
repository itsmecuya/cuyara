/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungongkir",
  alias: [],
  category: "store",
  description: "Hitung berat volumetrik paket (P x L x T / 6000) & estimasi ongkir",
  usage: ".hitungongkir <P_cm> <L_cm> <T_cm> <tarif_per_kg>",
  example: ".hitungongkir 30 20 20 12000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [p, l, t, tarif] = (m.text || "").trim().split(/\s+/).map(Number);
  if (!p || !l || !t) {
    return m.reply("✦ 「 🚚 *BERAT VOLUMETRIK & ONGKIR* 」\n\n✧ Format: *.hitungongkir <P> <L> <T> [tarif_per_kg]*\n✧ Contoh: *.hitungongkir 30 20 20 12000*");
  }
  const vol = (p * l * t) / 6000;
  const billedKg = Math.max(1, Math.ceil(vol));
  let txt = `✦ 「 🚚 *KALKULASI VOLUMETRIK* 」\n\n` +
    `✧ Dimensi    : ${p} × ${l} × ${t} cm\n` +
    `✧ Berat Vol. : ${vol.toFixed(2)} kg\n` +
    `✧ Berat Tagih: *${billedKg} kg*`;
  if (tarif > 0) txt += `\n✧ Est. Ongkir: *Rp ${(billedKg * tarif).toLocaleString("id-ID")}*`;
  return m.reply(txt);
}
export default { config: pluginConfig, handler };
