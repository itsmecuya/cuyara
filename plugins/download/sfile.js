/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const sfileSearch = ElysiaRuntime.sfileSearch;
const sfileDownload = ElysiaRuntime.sfileDownload;

const pluginConfig = {
    name: "sfile",
    alias: ["sfiledl"],
    category: "download",
    description: "sfile",
    usage: ".sfile",
    example: ".sfile",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function handler(m, { conn, text, command }) {
    if (!text) throw 'Masukkan query atau link!'

    if (command === 'sfile') {
      const results = await sfileSearch(text)

      if (!results.length) throw 'File tidak ditemukan'

      let msg = '🔎 Hasil pencarian:\n\n'

      results.slice(0, 10).forEach((v, i) => {
        msg += `${i + 1}. ${v.title}\n`
        msg += `📦 ${v.size}\n`
        msg += `🔗 ${v.link}\n\n`
      })

      m.reply(msg)
    }

    if (command === 'sfiledl') {
      if (!text.includes('sfile.co')) throw 'Link tidak valid'

      const { metadata, download } = await sfileDownload(text, true)

      const caption = `📄 Nama: ${metadata.filename}
📦 Tipe: ${metadata.mimetype}
⬇️ Download: ${metadata.download_count}
👤 Author: ${metadata.author_name}`

      await conn.sendFile(m.chat, download, metadata.filename, caption, m)
    }
  }

export { pluginConfig as config, handler }
