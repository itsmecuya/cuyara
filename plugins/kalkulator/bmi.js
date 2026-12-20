/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "bmi",
  alias: [],
  category: "kalkulator",
  description: 'Hitung indeks massa tubuh BMI (.bmi berat_kg tinggi_cm)',
  usage: '.bmi',
  example: '.bmi',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const [w,h]=(m.text||"").split(/\s+/).map(Number);if(!w||!h)return m.reply("Format: .bmi <kg> <cm>");const v=w/((h/100)**2);const s=v<18.5?"Kurus":v<25?"Ideal":v<30?"Gemuk":"Obesitas";return m.reply(`⚖️ *BMI:* *${v.toFixed(1)}* (${s})`);
}

export { pluginConfig as config, handler };
