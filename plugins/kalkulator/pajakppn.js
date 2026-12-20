/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "pajakppn",
  alias: [],
  category: "kalkulator",
  description: 'Hitung PPN 11% dari harga',
  usage: '.pajakppn',
  example: '.pajakppn',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const h=Number(m.text);if(!h)return m.reply("Format: .pajakppn <harga>");const p=h*0.11;return m.reply(`🧾 Harga: Rp${h.toLocaleString("id-ID")}\n📊 PPN 11%: Rp${p.toLocaleString("id-ID")}\n✅ Total: *Rp${(h+p).toLocaleString("id-ID")}*`);
}

export { pluginConfig as config, handler };
