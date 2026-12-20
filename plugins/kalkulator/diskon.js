/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "diskon",
  alias: [],
  category: "kalkulator",
  description: 'Hitung harga setelah diskon (.diskon 100000 25)',
  usage: '.diskon',
  example: '.diskon',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const [h,d]=(m.text||"").split(/\s+/).map(Number);if(!h||isNaN(d))return m.reply("Format: .diskon <harga> <persen>");const pot=h*(d/100);return m.reply(`🏷️ Harga awal: Rp${h.toLocaleString("id-ID")}\n💸 Diskon ${d}%: -Rp${pot.toLocaleString("id-ID")}\n✅ *Total Bayar: Rp${(h-pot).toLocaleString("id-ID")}*`);
}

export { pluginConfig as config, handler };
