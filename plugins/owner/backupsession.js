/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import fs from 'fs'
import path from 'path'
import te from '../../src/lib/core/error.js'
import { backupSessionNow, listBackups } from '../../src/lib/system/session-backup.js'

const pluginConfig = {
    name: 'backupsession',
    alias: ['backupsesi', 'bckpsession', 'sessionbackup'],
    category: 'owner',
    description: 'Backup manual folder session (tidak ada backup otomatis)',
    usage: '.backupsession',
    example: '.backupsession',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 30,
    energi: 0,
    isEnabled: true
}

const dirSize = (dir) => {
    let total = 0
    try {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const p = path.join(dir, e.name)
            total += e.isDirectory() ? dirSize(p) : fs.statSync(p).size
        }
    } catch {}
    return total
}
const fmt = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`)

async function handler(m) {
    await m.react('💾')
    try {
        const target = backupSessionNow()
        if (!target) {
            await m.react('❌')
            return m.reply('❌ Backup gagal. Folder session / creds.json tidak ditemukan.')
        }

        await m.react('✅')
        await m.reply(
            `╭┈┈⬡「 💾 *ʙᴀᴄᴋᴜᴘ sᴇssɪᴏɴ* 」\n` +
            `┃ 📁 Lokasi: *database/backup-session/${path.basename(target)}*\n` +
            `┃ 📦 Ukuran: *${fmt(dirSize(target))}*\n` +
            `┃ 🗂️ Backup tersimpan: *${listBackups().length}*\n` +
            `╰┈┈┈┈┈┈┈┈⬡\n\n` +
            `> Backup hanya dibuat manual lewat perintah ini. Backup lama di luar batas terakhir otomatis dihapus.`
        )
    } catch (error) {
        await m.react('❌')
        await te(m, error)
    }
}

export { pluginConfig as config, handler }
