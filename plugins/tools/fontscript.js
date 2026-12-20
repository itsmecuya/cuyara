/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "fontscript",
  alias: [],
  category: "tools",
  description: 'Ubah teks menjadi huruf Sambung (Script)',
  usage: '.fontscript <teks>',
  example: '.fontscript <teks>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  if (!m.text) return m.reply("Masukkan teks! Contoh: `.fontscript CUYARA Assistant`");
  const out = [...m.text].map(c => {
    const code = c.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(120016 + (code - 65));
    if (code >= 97 && code <= 122) return String.fromCodePoint(120042 + (code - 97));
    return c;
  }).join("");
  return m.reply(out);

}

export { pluginConfig as config, handler };
