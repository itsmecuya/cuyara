/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getDatabase } from '../../src/lib/data/database.js'
import { getThumbUrl } from '../../src/lib/core/media.js'
import config from '../../config.js'

const pluginConfig = {
    name: 'setthumb',
    alias: ['setmedia', 'cekmedia'],
    category: 'owner',
    description: 'Mengatur URL thumbnail bot',
    usage: '.setthumb <key> <url>',
    example: '.setthumb menu https://example.com/menu.jpg',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 3,
    energi: 0,
    isEnabled: true
}

const isUrl = (v) => /^https?:\/\/\S+$/i.test(v || '')

async function handler(m, { args }) {
    const db = getDatabase()
    const thumbKeys = Object.keys(config.thumbUrl || {})
    const [key, value] = args

    if (!key) {
        const rows = thumbKeys.map((k) => `• ${k}: ${getThumbUrl(k) || '-'}`)
        return m.reply(
            `🖼️ *MEDIA BOT*\n\n${rows.join('\n')}\n\n` +
            `Ubah: \`${m.prefix}setthumb <key> <url>\`\nHapus override: \`${m.prefix}setthumb <key> reset\``
        )
    }

    const name = key === 'ppkosong' ? 'ppKosong' : key
    const valid = [...thumbKeys]
    if (!valid.includes(name)) {
        return m.reply(`❌ Key tidak dikenal.\nPilihan: ${valid.join(', ')}`)
    }

    const current = { ...(db.setting('mediaUrl') || {}) }

    if (value === 'reset') {
        delete current[name]
        db.setting('mediaUrl', current)
        return m.reply(`♻️ Override *${name}* dihapus, kembali memakai config.js`)
    }

    if (!isUrl(value)) {
        return m.reply(`❌ URL tidak valid.\nContoh: \`${m.prefix}setthumb ${name} https://example.com/file\``)
    }

    current[name] = value
    db.setting('mediaUrl', current)
    return m.reply(`✅ *${name}* diatur ke:\n${value}`)
}

export { pluginConfig as config, handler }
