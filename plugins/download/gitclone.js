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
    name: "gitclone",
    alias: [],
    category: "download",
    description: "gitclone",
    usage: ".gitclone",
    example: ".gitclone",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const regex = /(?:https|git)(?::\/\/|@)github\.com[\/:]([^\/:]+)\/(.+)/i
  async function handler(m, { conn, args, usedPrefix, command }) {
      if (!args[0]) throw `Example user ${usedPrefix}${command} https://github.com/ImYanXiao/Elaina-MultiDevice`
      if (!regex.test(args[0])) throw 'Url Tidak Valid! '
      let [_, user, repo] = args[0].match(regex) || []
      repo = repo.split(/[\/?#]/)[0].replace(/\.git$/, '')
      let url = `https://api.github.com/repos/${user}/${repo}/zipball`
      let head = await fetch(url, { method: 'HEAD' })
      let disposition = head.headers.get('content-disposition')
      if (!head.ok || !disposition) throw 'Repo tidak ditemukan atau bersifat private!'
      let filename = disposition.match(/attachment; filename=(.*)/)?.[1] || `${repo}.zip`
      await m.reply(`D o w n l o a d i n g. . .`)
      await conn.sendFile(m.chat, url, filename, null, m)
  }

export { pluginConfig as config, handler }
