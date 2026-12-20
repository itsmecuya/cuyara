/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import fs from 'fs'
import path from 'path'
import { ZipArchive } from 'archiver'
import * as timeHelper from '../core/time.js'
import config from '../../../config.js'
import { getAppDir, getDbBaseDir, getDbMainDir, getStorageBaseDir, getRuntimeTempDir } from '../system/runtime-env.js'
const getDatabaseDir = () => getDbBaseDir()
const getTempDir = () => getRuntimeTempDir('temp')

const SCHEMA_VERSION = '1.0.0'

function getBackupMetadata() {
    return {
        schemaVersion: SCHEMA_VERSION,
        createdAt: new Date().toISOString(),
        botVersion: '1.0.0',
        nodeVersion: process.version,
        platform: process.platform,
        files: 0
    }
}

function ensureDir(dir) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
    }
}

async function createDatabaseBackup() {
    return new Promise((resolve, reject) => {
        const tempDir = getTempDir()
        const databaseDir = getDatabaseDir()
        ensureDir(tempDir)

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
        const backupPath = path.join(tempDir, `store_backup_${timestamp}.zip`)

        const output = fs.createWriteStream(backupPath)
        const archive = new ZipArchive({ zlib: { level: 9 } })

        const metadata = getBackupMetadata()
        let fileCount = 0

        output.on('close', () => {
            metadata.files = fileCount
            metadata.size = archive.pointer()
            resolve({
                path: backupPath,
                size: archive.pointer(),
                fileCount,
                timestamp,
                metadata
            })
        })

        archive.on('error', reject)
        archive.on('entry', () => fileCount++)
        archive.pipe(output)

        archive.append(JSON.stringify(metadata, null, 2), { name: 'backup_metadata.json' })

        if (fs.existsSync(databaseDir)) {
            fs.promises.readdir(databaseDir, { withFileTypes: true }).then(entries => {
                for (const entry of entries) {
                    const fullPath = path.join(databaseDir, entry.name)

                    if (entry.name.endsWith('.zip')) continue

                    if (entry.isDirectory()) {
                        archive.directory(fullPath, `database/${entry.name}`)
                    } else if (entry.isFile()) {
                        archive.file(fullPath, { name: `database/${entry.name}` })
                    }
                }

                const storageDir = getStorageBaseDir()
                if (fs.existsSync(storageDir)) {
                    const dbFile = path.join(storageDir, 'database.json')
                    if (fs.existsSync(dbFile)) {
                        archive.file(dbFile, { name: 'storage/database.json' })
                    }
                }

                const rootDbFile = path.join(getAppDir(), 'db.json')
                if (fs.existsSync(rootDbFile)) {
                    archive.file(rootDbFile, { name: 'db.json' })
                }

                const mainDbFile = path.join(getDbMainDir(), 'db.json')
                if (fs.existsSync(mainDbFile)) {
                    archive.file(mainDbFile, { name: 'database/main/db.json' })
                }

                archive.finalize()
            }).catch(reject)
        } else {
            archive.finalize()
        }
    })
}

async function sendStoreBackup(sock) {
    if (!sock) {
        console.error('[StoreBackup] Socket not provided')
        return { success: false, error: 'Socket not initialized' }
    }

    const ownerNumbers = config.owner?.number || []

    if (ownerNumbers.length === 0) {
        return { success: false, error: 'No owner number configured' }
    }

    const ownerNumber = String(ownerNumbers[0]).replace(/[^0-9]/g, '')
    if (!ownerNumber) {
        return { success: false, error: 'Invalid owner number' }
    }

    const ownerJid = `${ownerNumber}@s.whatsapp.net`

    try {
        console.log('[StoreBackup] Creating database backup...')
        const backupInfo = await createDatabaseBackup()

        const sizeInKB = (backupInfo.size / 1024).toFixed(2)
        const sizeDisplay = backupInfo.size > 1024 * 1024
            ? `${(backupInfo.size / (1024 * 1024)).toFixed(2)} MB`
            : `${sizeInKB} KB`

        const caption =
            `🗃️ *ꜱᴛᴏʀᴇ ʙᴀᴄᴋᴜᴘ*\n\n` +
            `╭┈┈⬡「 📋 *ɪɴꜰᴏ* 」\n` +
            `┃ 📅 Waktu: ${timeHelper.formatDateTime('DD MMMM YYYY HH:mm:ss')} WIB\n` +
            `┃ 📦 Size: ${sizeDisplay}\n` +
            `┃ 📁 Files: ${backupInfo.fileCount}\n` +
            `┃ 🔖 Schema: v${SCHEMA_VERSION}\n` +
            `╰┈┈┈┈┈┈┈┈⬡\n\n` +
            `> Type-safe backup. Kompatibel dengan versi mendatang.\n` +
            `> ${config.bot?.name || 'CUYARA Assistant'} Store Backup System`

        await sock.sendMessage(ownerJid, {
            document: { url: backupInfo.path },
            mimetype: 'application/zip',
            fileName: path.basename(backupInfo.path),
            caption
        })

        try {
            await fs.promises.unlink(backupInfo.path)
        } catch {}

        console.log(`[StoreBackup] Backup sent to owner (${sizeDisplay})`)
        return { success: true, size: sizeDisplay, files: backupInfo.fileCount }

    } catch (error) {
        console.error('[StoreBackup] Error:', error.message)
        return { success: false, error: error.message }
    }
}

export { createDatabaseBackup, sendStoreBackup, getBackupMetadata, SCHEMA_VERSION }
