/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "zakatfitrah",
  alias: [],
  category: "islami",
  description: 'Kalkulator Zakat Fitrah (.zakatfitrah jumlah_orang)',
  usage: '.zakatfitrah',
  example: '.zakatfitrah',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const n=Math.max(1,parseInt(m.text,10)||1);return m.reply(`🌾 *ZAKAT FITRAH (${n} orang)*\n• Beras: *${(n*2.5).toFixed(1)} kg* (atau ${(n*3.5).toFixed(1)} liter)\n• Estimasi Uang (@Rp45.000): *Rp${(n*45000).toLocaleString("id-ID")}*`);
}

export { pluginConfig as config, handler };
