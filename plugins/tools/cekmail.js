/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const tempMailInbox = ElysiaRuntime.tempMailInbox;

const pluginConfig = {
    name: "cekmail",
    alias: ["mail"],
    category: "tools",
    description: "cekmail <email>",
    usage: ".cekmail <email>",
    example: ".cekmail <email>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const fail = (reply, e) => reply(e.friendly ? e.message : `❌ ${e.message}`)

  async function inbox(reply, prefix, email) {
      if (!email) return reply(`Contoh: ${prefix}cekmail <alamat_email>`)

      const { mailbox, messages } = await tempMailInbox(email)
      if (!messages.length) return reply('📭 Belum ada pesan yang masuk.')

      let out = `📥 *Daftar Pesan Masuk*\n📫 Email: ${mailbox}\n\n`
      out += messages.map((v, i) => `🔹 *${i + 1}*. ${v.subject || '(Tanpa Subjek)'}\n📩 ID: ${v.id}`).join('\n\n')
      return reply(out + `\n\nBaca isi pesan: *${prefix}pesanmail <id>*`)
  }

  async function handler(m, { text, reply, prefix }) {
      try {
          return await inbox(reply, prefix, String(text || '').trim())
      } catch (e) {
          fail(reply, e)
      }
  }

export { pluginConfig as config, handler }
