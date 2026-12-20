/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const pluginConfig = {
    name: "getnumber",
    alias: [],
    category: "tools",
    description: "getnumber",
    usage: ".getnumber",
    example: ".getnumber",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function handler(m, { sock, conn, text, usedPrefix, command }) {
      const client = sock || conn;
      let number = '';

      if (m.quoted) {
          const quotedSender = m.quoted.sender || m.quoted.key?.participant || m.quoted.key?.remoteJid || '';
          number = quotedSender.replace(/[^0-9]/g, '');
      } else if (m.mentionedJid && m.mentionedJid.length > 0) {
          number = m.mentionedJid[0].replace(/[^0-9]/g, '');
      } else if (text) {
          number = text.replace(/[^0-9]/g, '');
      } else {
          number = m.sender.replace(/[^0-9]/g, '');
      }

      if (!number) return m.reply(`*ᴄᴏɴᴛᴏʜ:* \`${usedPrefix + command} @tag/reply\``);

      return m.reply(`📋 *Nomor:* \`${number}\``);
  };

export { pluginConfig as config, handler }
