/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { getCanvas } from '../../src/lib/system/canvas-loader.js';
let createCanvas, loadImage;
import axios from 'axios';

const config = ElysiaRuntime.config;

  const pluginConfig = {
      name: 'fakesp',
      alias: ['spfake', 'suratpanggilan', 'fakesuratpanggil'],
      category: "maker",
      description: 'Bikin fake surat panggilan (buat konten/gaguan doang)',
      usage: '.fakesp <nama> | <instansi>',
      example: '.fakesp CUYARA Assistant | OSIS',
      isOwner: false,
      isPremium: false,
      isGroup: false,
      isPrivate: false,
      cooldown: 5,
      energi: 1,
      isEnabled: true
  }

  const TEMPLATE_URL = 'https://i.imgur.com/sp-template.png'

  async function downloadImage(url) {
      const response = await axios.get(url, { responseType: 'arraybuffer' })
      return Buffer.from(response.data)
  }

  async function generateFakeSP(nama, instansi) {
      const templateBuffer = await downloadImage(TEMPLATE_URL)
      const template = await loadImage(templateBuffer)

      const canvas = createCanvas(template.width, template.height)
      const ctx = canvas.getContext('2d')

      ctx.drawImage(template, 0, 0)

      ctx.font = 'bold 18px "Times New Roman"'
      ctx.fillStyle = '#000000'
      ctx.textAlign = 'center'

      ctx.fillText(nama.toUpperCase(), canvas.width / 2, 250)
      ctx.fillText(instansi.toUpperCase(), canvas.width / 2, 320)

      const now = new Date()
      ctx.font = '14px "Times New Roman"'
      ctx.fillText(now.toLocaleDateString('id-ID'), canvas.width / 2, 400)
      ctx.fillText('Pukul: 08.00 WIB', canvas.width / 2, 440)
      ctx.fillText('Tempat: Ruang Rapat Utama', canvas.width / 2, 480)

      return canvas.toBuffer('image/png')
  }

  async function handler(m, { sock }) {
  ({ createCanvas, loadImage } = await getCanvas());
      const text = m.args.join(' ') || m.text?.trim() || ''
      if (!text) return m.reply(`*Cara pakai:*\n${m.prefix}fakesp <nama> | <instansi>\nContoh: .fakesp CUYARA Assistant | OSIS`)

      const parts = text.split('|').map(p => p.trim())
      const nama = parts[0] || 'Darling'
      const instansi = parts[1] || 'OSIS'

      m.react('💕')
      await m.reply(`⏳ *Processing...*`)

      try {
          const imageBuffer = await generateFakeSP(nama, instansi)
          await sock.sendMessage(m.chat, { image: imageBuffer, caption: `💕 *FAKE SURAT PANGGILAN* 💕\n\n✅ Nama: ${nama}\n📌 Instansi: ${instansi}\n\n💗 *CUYARA Assistant:* Kamu dipanggil nih darling~` }, { quoted: m })
          m.react('✅')
      } catch (err) {
          m.react('💔')
          m.reply(`Error: ${err.message}`)
      }
  }

export { pluginConfig as config, handler }
