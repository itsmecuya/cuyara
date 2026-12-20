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
    name: "ephoto",
    alias: [],
    category: "maker",
    description: "ephoto",
    usage: ".ephoto",
    example: ".ephoto",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const EFFECTS = [
      'glitchtext',
      'writetext',
      'advancedglow',
      'typographytext',
      'pixelglitch',
      'neonglitch',
      'flagtext',
      'flag3dtext',
      'deletingtext',
      'blackpinkstyle',
      'glowingtext',
      'underwatertext',
      'logomaker',
      'cartoonstyle',
      'papercutstyle',
      'watercolortext',
      'effectclouds',
      'blackpinklogo',
      'gradienttext',
      'summerbeach',
      'luxurygold',
      'multicoloredneon',
      'sandsummer',
      'galaxywallpaper',
      '1917style',
      'makingneon',
      'royaltext',
      'freecreate',
      'galaxystyle',
      'amongustext',
      'rainytext',
      'lighteffects',
  ]

  async function handler(m, { reply, prefix }) {
      const list = EFFECTS.map(e => `• \`${prefix}${e}\``).join('\n')

      return reply(
          `🎨 *ᴇᴘʜᴏᴛᴏ ᴇꜰꜰᴇᴄᴛs*\n\n` +
          `> Buat efek text keren!\n\n` +
          `╭┈┈⬡「 📋 *ᴅᴀꜰᴛᴀʀ ᴇꜰᴇᴋ* 」\n${list}\n╰┈┈┈┈┈┈┈┈⬡\n\n` +
          `> *Contoh:* ${prefix}glitchtext CUYARA Assistant`
      )
  }

export { pluginConfig as config, handler }
