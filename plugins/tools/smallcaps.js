/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "smallcaps",
  alias: [],
  category: "tools",
  description: 'Ubah teks menjadi gaya Small Caps',
  usage: '.smallcaps',
  example: '.smallcaps',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const M="ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ";if(!m.text)return m.reply("Masukkan teks!");return m.reply([...m.text.toLowerCase()].map(c=>{const i=c.charCodeAt(0)-97;return i>=0&&i<26?M[i]:c;}).join(""));
}

export { pluginConfig as config, handler };
