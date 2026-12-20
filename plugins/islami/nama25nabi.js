/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "nama25nabi",
  alias: [],
  category: "islami",
  description: 'Daftar 25 Nabi & Rasul wajib diketahui',
  usage: '.nama25nabi',
  example: '.nama25nabi',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📜 *25 NABI & RASUL*\\nAdam, Idris, Nuh, Hud, Shaleh, Ibrahim, Luth, Ismail, Ishaq, Yaqub, Yusuf, Ayyub, Syuaib, Musa, Harun, Zulkifli, Daud, Sulaiman, Ilyas, Ilyasa, Yunus, Zakaria, Yahya, Isa, Muhammad SAW.');
}

export { pluginConfig as config, handler };
