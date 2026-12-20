/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from 'axios'
import config from '../../config.js'
import { Button } from '../../src/lib/core/builder.js'

const TQTO_THUMB_URL = 'https://cdn.zass.in/LBvSfeCjtZ.jpeg'

const pluginConfig = {
    name: 'tqto',
    alias: ['thanksto', 'thanks', 'credits', 'kredit'],
    category: 'main',
    description: 'Menampilkan daftar kontributor & kreator CUYARA Automation',
    usage: '.tqto',
    example: '.tqto',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock, prefix }) {
    const p = prefix || m.prefix || '.'
    const botName = config.bot?.name || 'CUYARA Automation'
    const ownerName = config.owner?.name || '@ITSME.CUYA'
    const version = config.bot?.version || '3.0'

    const credits = [
        { name: ownerName, role: 'Owner & Architect', icon: '👑' },
        { name: '@rexxhayanasi/elaina-baileys', role: 'WhatsApp Baileys', icon: '⚙️' },
        { name: 'YannRzy', role: 'Creator / Dev KaguyaMD', icon: '👾' },
        { name: 'Zanspiw', role: 'Script Reviewer & YouTuber', icon: '👾' },
        { name: 'All Users & Supporters', role: 'Community', icon: '💖' },
    ]

    const contentText = [
        `—–·「 💐 *SPECIAL THANKS TO* 」·–—`,
        `   ✧ Bot Name  : *${botName}*`,
        `   ✧ Architect : *${ownerName}*`,
        `   ✧ Version   : v${version}`,
    ].join('\n')

    const footerText = [
        `—–·「 🌟 *KONTRIBUTOR* 」·–—`,
        ...credits.map((c) => `   ✧ ${c.icon} *${c.name}* — _${c.role}_`),
        ``,
        ` Enjoy the bot's features`,
    ].join('\n')

    const tqtoThumb = await axios
        .get(TQTO_THUMB_URL, { responseType: 'arraybuffer', timeout: 10000 })
        .then((r) => Buffer.from(r.data))
        .catch(() => null)

    const contextInfo = {
        ...(m.sender ? { mentionedJid: [m.sender] } : {}),
        forwardingScore: 777,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
            newsletterJid: config.saluran?.id || '120363432723285710@newsletter',
            newsletterName: config.saluran?.name || botName,
            serverMessageId: 127,
        },
    }

    try {
        const btn = new Button(sock)
            .setImage(tqtoThumb || TQTO_THUMB_URL)
            .setBody(contentText)
            .setFooter(footerText)
            .setContextInfo(contextInfo)
            .addSelection('✨ Pilih Menu')
            .makeSection('list menu')
            .makeRow('', '📋 All Menu', 'Lihat semua daftar fitur bot', `${p}allmenu`)
            .makeRow('', '👤 Profile', 'Lihat kartu profil kamu', `${p}profile`)
            .makeRow('', '👑 Owner', 'Hubungi pemilik bot', `${p}owner`)

        await btn.send(m.chat, { quoted: m.raw || m })
    } catch {
        await m.reply(`${contentText}\n\n${footerText}`)
    }
}

export { pluginConfig as config, handler }
