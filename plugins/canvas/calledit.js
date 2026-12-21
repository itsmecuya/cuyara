/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { existsSync as _tplExists } from 'node:fs'
let createCanvas = null
let loadImage = null
import { tryGetCanvas } from '../../src/lib/system/canvas-loader.js'
async function ensureCanvas() {
  if (createCanvas) return
  const canvasModule = await tryGetCanvas()
  if (!canvasModule) throw new Error('Canvas native dependency tidak tersedia pada perangkat ini.')
  Object.assign(globalThis, {})
  createCanvas = canvasModule.createCanvas; loadImage = canvasModule.loadImage
}
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import te from '../../src/lib/core/error.js'

const pluginConfig = {
    name: 'calledit',
    alias: [],
    category: 'canvas',
    description: 'Membuat edit gambar call WhatsApp dari foto yang dikirim pengguna',
    usage: '.calledit <waktu>/<nama> + foto',
    example: '.calledit 0.09/Jack + foto',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 1,
    isEnabled: true
}

const TEMPLATE = join(process.cwd(), 'assets', 'calledit-template.png')
const W = 674
const H = 1536
const AVATAR_X = W / 2
const AVATAR_Y = 655
const AVATAR_RADIUS = 134

let templateCache = null
let templateImageCache = null

async function getTemplate() {
    if (!templateCache) templateCache = await readFile(TEMPLATE)
    return templateCache
}

async function getTemplateImage() {
    if (!_tplExists(TEMPLATE)) return null
    if (!templateImageCache) {
        templateImageCache = await loadImage(await getTemplate())
    }
    return templateImageCache
}

function drawCircleImage(ctx, image, cx, cy, radius) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.clip()

    const iw = image.width || 1
    const ih = image.height || 1
    const scale = Math.max((radius * 2) / iw, (radius * 2) / ih)
    const dw = iw * scale
    const dh = ih * scale
    const dx = cx - dw / 2
    const dy = cy - dh / 2
    ctx.drawImage(image, dx, dy, dw, dh)
    ctx.restore()
}

function drawFallbackCallScreen(ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#17232b')
    bg.addColorStop(0.55, '#0b141a')
    bg.addColorStop(1, '#061016')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    ctx.fillStyle = '#dce5e9'
    ctx.font = '18px Arial, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('9:41', 34, 42)
    ctx.textAlign = 'right'
    ctx.fillText('●  Wi-Fi  ▰', W - 30, 42)

    ctx.textAlign = 'center'
    ctx.fillStyle = '#f1f3f4'
    ctx.font = 'bold 24px Arial, sans-serif'
    ctx.fillText('WhatsApp', AVATAR_X, 88)
    ctx.fillStyle = '#aebac1'
    ctx.font = '16px Arial, sans-serif'
    ctx.fillText('Panggilan suara', AVATAR_X, 178)

    ctx.fillStyle = '#26343d'
    ctx.beginPath()
    ctx.arc(AVATAR_X, AVATAR_Y, AVATAR_RADIUS + 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#43545f'
    ctx.beginPath()
    ctx.arc(AVATAR_X, AVATAR_Y - 34, 52, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(AVATAR_X, AVATAR_Y + 78, 88, 62, 0, Math.PI, 0)
    ctx.fill()

    ctx.fillStyle = '#dce5e9'
    ctx.font = '18px Arial, sans-serif'
    ctx.fillText('Memanggil…', AVATAR_X, 850)

    const buttons = [
        { x: 110, label: 'Mic', color: '#26343d' },
        { x: 260, label: 'Audio', color: '#26343d' },
        { x: 410, label: 'Video', color: '#26343d' },
        { x: 560, label: 'Akhiri', color: '#e53935' },
    ]
    for (const button of buttons) {
        ctx.fillStyle = button.color
        ctx.beginPath()
        ctx.arc(button.x, 1190, 48, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#f1f3f4'
        ctx.font = '14px Arial, sans-serif'
        ctx.fillText(button.label, button.x, 1265)
    }
}

function drawHeaderText(ctx, name, duration) {
    // The template contains the exact WhatsApp call layout; this writes only
    // the dynamic header values on top of the cleaned template.
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'

    ctx.fillStyle = '#f1f3f4'
    ctx.font = 'bold 22px Arial, sans-serif'
    ctx.fillText(name, AVATAR_X, 111)

    ctx.fillStyle = '#aebac1'
    ctx.font = '18px Arial, sans-serif'
    ctx.fillText(String(duration), AVATAR_X, 140)
    ctx.restore()
}

async function generateLocalCallEdit(name, duration, avatarBuffer) {
    const canvas = createCanvas(W, H)
    const ctx = canvas.getContext('2d')
    const template = await getTemplateImage()

    // Prefer the exact reference template when present; render a native
    // WhatsApp-style fallback when the optional image asset is absent.
    if (template) ctx.drawImage(template, 0, 0, W, H)
    else drawFallbackCallScreen(ctx)

    drawHeaderText(ctx, name, duration)

    // Place the user-supplied image directly inside the reference circle.
    // The original white ring remains untouched because the photo is clipped
    // slightly inside it.
    if (avatarBuffer) {
        const avatar = await loadImage(avatarBuffer)
        drawCircleImage(ctx, avatar, AVATAR_X, AVATAR_Y, AVATAR_RADIUS)
    }

    return canvas.toBuffer('image/png')
}

async function handler(m, { sock }) {
  await ensureCanvas()
    const text = String(m.text || '').trim()

    if (!text.includes('/')) {
        return m.reply(
            `⚠️ *CARA PAKAI*\n\n` +
            `Kirim foto dengan caption:\n` +
            `> \`${m.prefix}calledit <waktu>/<nama>\`\n\n` +
            `Contoh: \`${m.prefix}calledit 0.09/Jack\`\n\n` +
            `📷 Foto yang kamu kirim akan langsung ditempel ke lingkaran profil.`
        )
    }

    const [rawWaktu, ...nameParts] = text.split('/')
    const waktu = rawWaktu.trim()
    const nama = nameParts.join('/').trim()

    if (!waktu) return m.reply('❌ Waktu tidak boleh kosong!')
    if (!nama) return m.reply('❌ Nama tidak boleh kosong!')
    if (nama.length > 60) return m.reply('❌ Nama terlalu panjang. Maksimal 60 karakter.')

    const imageSource = m.isImage ? m : (m.quoted?.isImage ? m.quoted : null)
    if (!imageSource?.download) {
        return m.reply(
            `❌ Foto wajib dikirim.\n\n` +
            `Kirim foto + caption \`${m.prefix}calledit ${waktu}/${nama}\` ` +
            `atau reply foto lalu kirim perintah tersebut.`
        )
    }

    await m.react('🕕')

    try {
        const imageBuffer = await imageSource.download()
        if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
            throw new Error('Gagal mengunduh gambar')
        }

        const result = await generateLocalCallEdit(nama, waktu, imageBuffer)
        await sock.sendMedia(m.chat, result, null, m, { type: 'image' })
        await m.react('✅')
    } catch (error) {
        console.log('[calledit] Error:', error)
        await m.react('❌')
        return m.reply(te(m.prefix, m.command, m.pushName))
    }
}

export { pluginConfig as config, handler }
