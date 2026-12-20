/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import axios from 'axios'
import FormData from 'form-data'
import * as cheerio from 'cheerio'

const pluginConfig = {
    name: "multicoloredneon",
    alias: [],
    category: "maker",
    description: "multicoloredneon <text>",
    usage: ".multicoloredneon <text>",
    example: ".multicoloredneon <text>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const EFFECT_URL = 'https://en.ephoto360.com/create-multicolored-neon-light-signatures-591.html'
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/105.0.0.0 Safari/537.36'

  async function ephotoEffect(url, textInput) {
      const formData = new FormData()

      const initialResponse = await axios.get(url, {
          headers: { 'user-agent': UA }
      })

      const $ = cheerio.load(initialResponse.data)

      const token = $('input[name=token]').val()
      const buildServer = $('input[name=build_server]').val()
      const buildServerId = $('input[name=build_server_id]').val()

      formData.append('text[]', textInput)
      formData.append('token', token)
      formData.append('build_server', buildServer)
      formData.append('build_server_id', buildServerId)

      const postResponse = await axios({
          url,
          method: 'POST',
          data: formData,
          headers: {
              'Accept': '*/*',
              'Accept-Language': 'en-US,en;q=0.9',
              'user-agent': UA,
              'cookie': initialResponse.headers['set-cookie']?.join('; '),
              ...formData.getHeaders()
          }
      })

      const $$ = cheerio.load(postResponse.data)
      const formValueInput = JSON.parse($$('input[name=form_value_input]').val())
      formValueInput['text[]'] = formValueInput.text
      delete formValueInput.text

      const { data: finalResponseData } = await axios.post(
          'https://en.ephoto360.com/effect/create-image',
          new URLSearchParams(formValueInput),
          {
              headers: {
                  'user-agent': UA,
                  'cookie': initialResponse.headers['set-cookie'].join('; ')
              }
          }
      )

      return buildServer + finalResponseData.image
  }

  async function handler(m, { sock, reply, prefix, command, text }) {
      if (!text) {
          return reply(`╭─── ❖ 『 ✨ *ELYSIA ARTWORK* 』 ❖\n│ ✦ Masukkan teks yang ingin dibuat!\n│ ✦ *Contoh:* ${prefix}${command} CUYARA Assistant`)
      }

      await m.react('🕕')

      try {
          const imageUrl = await ephotoEffect(EFFECT_URL, text)

          await sock.sendMessage(m.chat, {
              image: { url: imageUrl },
              caption: `✅ *Multicolored Neon Signature*\n\n> Text: ${text}`
          }, { quoted: m })

          await m.react('✅')
      } catch (e) {
          await m.react('❌')
          await reply(`╭─── ❖ 『 ⚠️ *GAGAL MEMPROSES* 』 ❖\n│ ✦ *Detail:* ${e.message}\n╰──────────────────❖\n_✦ CUYARA Assistant sudah mencoba memproses, silakan coba sesaat lagi ya~_`)
      }
  }

export { pluginConfig as config, handler }
