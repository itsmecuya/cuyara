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

const pluginConfig = {
    name: "idch",
    alias: ["cekidch", "channelid"],
    category: "channel",
    description: "Mengambil ID WhatsApp Channel dengan tombol salin",
    usage: ".idch <link channel>",
    example: ".idch https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

async function handler(m, { sock, text, reply, example }) {
    const url = String(text || '').trim().split(/\s+/)[0]
    if (!url) return example('https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d')
    const code = url.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i)?.[1]
    if (!code) return reply('⚠️ Link tautan channel tidak valid!')

    try {
        const res = await sock.newsletterMetadata('invite', code)
        if (!res?.id) return reply('Tidak dapat menemukan ID channel dari link tersebut.')
        const channelId = res.id

        let channelName = res.thread_metadata?.name?.text || res.name?.text || ''
        if (!channelName) {
            try {
                const { data } = await axios.get(`https://whatsapp.com/channel/${code}`, { headers: { 'User-Agent': UA }, timeout: 15000 })
                const t = String(data).match(/<title>(.*?)<\/title>/i)?.[1]
                if (t) channelName = t.replace(/<\/?[^>]+(>|$)/g, '').split('|')[0].trim()
            } catch {}
        }
        channelName ||= 'WhatsApp Channel'

        const botName = config.bot?.name || 'CUYARA Assistant'
        const teks =
            `╭─❖「 📢 *CHANNEL ID CHECKER* 」\n` +
            `│ 🏷️ Nama : *${channelName}*\n` +
            `│ 🆔 ID   : \`${channelId}\`\n` +
            `╰─────────────────────❖`

        try {
            const btn = new Button(sock)
                .setBody(teks)
                .setFooter(botName)
                .addButton('cta_copy', {
                    display_text: '📋 Copy ID Channel',
                    copy_code: channelId,
                })

            return await btn.send(m.chat, { quoted: m.raw || m })
        } catch {
            return await sock.sendMessage(
                m.chat,
                { text: `${teks}\n\n📋 Salin ID Channel: ${channelId}\n\n_${botName}_` },
                { quoted: m }
            )
        }
    } catch (err) {
        console.error('❌ idch Error:', err)
        return reply('Terjadi kesalahan saat mengambil ID channel!')
    }
}

export { pluginConfig as config, handler }
