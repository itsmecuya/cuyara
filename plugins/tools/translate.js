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

const pluginConfig = {
    name: "translate",
    alias: ["tr", "terjemah"],
    category: "tools",
    description: "translate <teks>",
    usage: ".translate <teks>",
    example: ".translate <teks>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const MAX_CHARS = 3000
  const NAMA = {
      id: 'Indonesia', en: 'Inggris', ja: 'Jepang', ko: 'Korea', zh: 'Mandarin', 'zh-cn': 'Mandarin', ar: 'Arab',
      ms: 'Melayu', jw: 'Jawa', su: 'Sunda', es: 'Spanyol', fr: 'Prancis', de: 'Jerman', pt: 'Portugis',
      ru: 'Rusia', hi: 'Hindi', th: 'Thailand', vi: 'Vietnam', tr: 'Turki', it: 'Italia', nl: 'Belanda'
  }
  const nama = (code) => NAMA[String(code).toLowerCase()] || String(code).toUpperCase()

  async function translate(text, to, from = 'auto') {
      const { data } = await axios.get('https://translate.googleapis.com/translate_a/single', {
          params: { client: 'gtx', sl: from, tl: to, dt: 't', q: text },
          headers: { 'user-agent': 'Mozilla/5.0' },
          timeout: 15000
      })
      const out = (data?.[0] || []).map(part => part?.[0] || '').join('').trim()
      if (!out) throw new Error('Hasil terjemahan kosong')
      return { text: out, from: data?.[2] || from, to }
  }

  async function handler(m, { text, command, prefix, reply }) {
      let input = String(text || '').trim()
      if (!input && m.quoted) input = String(m.quoted.text || '').trim()

      let to = null
      let from = 'auto'
      const mm = input.match(/^([a-z]{2,3}(?:-[a-z]{2,4})?|auto)\s*[|>]\s*([a-z]{2,3}(?:-[a-z]{2,4})?)\s+([\s\S]+)$/i)
      if (mm) {
          from = mm[1].toLowerCase()
          to = mm[2].toLowerCase()
          input = mm[3].trim()
      }

      if (!input) {
          return reply(
              `*▢ TRANSLATE*\n\n` +
              `${prefix}translate <teks>  → otomatis (Indonesia ⇄ Inggris)\n` +
              `${prefix}translate id|ja <teks>  → pilih bahasa sendiri\n` +
              `${prefix}english <teks>  → ke Inggris\n` +
              `${prefix}indo <teks>  → ke Indonesia\n\n` +
              `Bisa juga reply pesan lalu ketik ${prefix}${command}`
          )
      }
      if (input.length > MAX_CHARS) return reply(`Teks terlalu panjang (${input.length} karakter, maks ${MAX_CHARS}).`)

      try {
          let result
          if (to) {
              result = await translate(input, to, from)
          } else {
              result = await translate(input, 'id')
              if (result.from === 'id') result = await translate(input, 'en', 'id')
          }

          return reply(`🌐 *Terjemahan* (${nama(result.from)} → ${nama(result.to)})\n\n${result.text}`)
      } catch (e) {
          console.error('[TRANSLATE]', e?.message || e)
          return reply(`Gagal menerjemahkan: ${e?.response?.status ? `server menolak (HTTP ${e.response.status})` : e?.message || 'error'}.\nCoba lagi sebentar.`)
      }
  }

export { pluginConfig as config, handler }
