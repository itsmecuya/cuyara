/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { readFile, unlink } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let _generateIQC = null;
let _generateIQCLoadError = null;
function getGenerateIQC() {
    if (_generateIQC) return _generateIQC;
    if (_generateIQCLoadError) return null;
    try {
        ({ generateIQC: _generateIQC } = require('iqc-canvas'));
        return _generateIQC;
    } catch (error) {
        _generateIQCLoadError = error;
        return null;
    }
}

const pluginConfig = {
    name: 'iqc',
    alias: ['iphonequote', 'fakechat'],
    category: 'canvas',
    description: 'Membuat Fake Quote iOS style.',
    usage: '.iqc [text/reply]',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 2,
    isEnabled: true,
};

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

function getMessageTime(m) {
    let ts = m.messageTimestamp;
    if (ts && typeof ts === 'object' && ts.low !== undefined) ts = ts.low;
    ts = Number(ts) * 1000;
    const date = Number.isFinite(ts) && ts > 0 ? new Date(ts) : new Date();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}.${minutes}`;
}

async function generateNativeIQC(targetText, timeStr, options = {}) {
    const native = await import('../../src/lib/system/native-media-bridge.js');
    if (!native.isNativeMediaBridgeConfigured()) {
        const error = new Error('iqc-canvas memerlukan @napi-rs/canvas dan Android Native Canvas Bridge belum tersedia.');
        error.cause = _generateIQCLoadError;
        throw error;
    }

    const width = 680;
    const height = 1209;
    const reactionEmojis = options.reactionEmojis || REACTION_EMOJIS;
    if (!Array.isArray(reactionEmojis) || (reactionEmojis.length !== 6 && reactionEmojis.length !== 7)) {
        throw new Error('Reaction emoji harus tepat 6 atau 7.');
    }
    const showPlusBtn = options.showPlusBtn !== false;
    const reactionBarWidth = reactionEmojis.length === 6 ? (showPlusBtn ? 511 : 490) : (showPlusBtn ? 540 : 510);
    const plusButtonX = reactionEmojis.length === 6 ? 459 : 488;
    const wrap = (value, maxChars) => {
        const output = [];
        let line = '';
        for (const word of String(value || '').split(/\s+/).filter(Boolean)) {
            const next = line ? line + ' ' + word : word;
            if (line && next.length > maxChars) {
                output.push(line);
                line = word;
            } else line = next;
        }
        if (line) output.push(line);
        return output;
    };
    const messageLines = wrap(targetText, 34).slice(0, 8);
    const bubbleWidth = Math.max(150, Math.min(460, Math.max(...messageLines.map(line => line.length), 0) * 12 + 98));
    const bubbleHeight = Math.max(96, messageLines.length * 48 + 64);
    const menuX = 20;
    const menuY = height - 7 * 80 - 10;
    const bubbleX = 22;
    const bubbleY = Math.max(120, menuY - bubbleHeight - 10);
    const layers = [
        { type: 'rect', x: 0, y: 0, width, height, color: '#0d0d0d' },
        { type: 'roundrect', x: 20, y: bubbleY - 88, width: reactionBarWidth, height: 80, radius: 40, color: '#272b2a' },
    ];
    reactionEmojis.forEach((emoji, index) => {
        layers.push({
            type: 'text', x: 20 + 20 + index * 70, y: bubbleY - 88,
            width: 50, height: 80, text: emoji, fontSize: 42,
            align: 'center', verticalAlign: 'center', color: '#ffffff',
        });
    });
    if (showPlusBtn) {
        layers.push({ type: 'circle', x: plusButtonX, y: bubbleY - 74, width: 52, height: 52, color: '#4a4e4d' });
        layers.push({ type: 'text', x: plusButtonX, y: bubbleY - 88, width: 52, height: 80, text: '+', fontSize: 38, bold: true, align: 'center', verticalAlign: 'center', color: '#c0c0c0' });
    }
    layers.push(
        { type: 'roundrect', x: bubbleX, y: bubbleY, width: bubbleWidth, height: bubbleHeight, radius: 26, color: '#1a1a1a' },
    );
    messageLines.forEach((line, index) => {
        layers.push({
            type: 'text', x: bubbleX + 24, y: bubbleY + 16 + index * 48,
            width: bubbleWidth - 42, height: 48, text: line,
            fontSize: 24, color: '#ffffff', align: 'left', verticalAlign: 'center',
        });
    });
    layers.push({
        type: 'text', x: bubbleX + 10, y: bubbleY + bubbleHeight - 36,
        width: bubbleWidth - 24, height: 24, text: timeStr,
        fontSize: 18, color: '#999999', align: 'right', verticalAlign: 'center',
    });

    const menuItems = [
        ['Balas', '↩', '#ffffff'],
        ['Teruskan', '➦', '#ffffff'],
        ['Salin', '▢', '#ffffff'],
        ['Beri Bintang', '★', '#ffffff'],
        ['Info', 'ⓘ', '#ffffff'],
        ['Laporkan', '⚑', '#ffffff'],
        ['Hapus', '⌫', '#ff3b30'],
    ];
    layers.push({ type: 'roundrect', x: menuX, y: menuY, width: 400, height: 560, radius: 15, color: '#2a2a2a' });
    menuItems.forEach(([label, icon, color], index) => {
        const rowY = menuY + index * 80;
        layers.push({
            type: 'text', x: menuX + 30, y: rowY + 8, width: 300, height: 64,
            text: label, fontSize: 28, color, align: 'left', verticalAlign: 'center',
        });
        layers.push({
            type: 'text', x: menuX + 330, y: rowY + 8, width: 45, height: 64,
            text: icon, fontSize: 32, color, align: 'center', verticalAlign: 'center',
        });
        if (index < menuItems.length - 1) {
            layers.push({ type: 'line', x: menuX + 25, y: rowY + 80, width: 350, height: 0, color: '#3a3a3a', strokeWidth: 1 });
        }
    });

    const outputPath = await native.renderNativeCanvasScene({
        width, height, backgroundColor: 0, layers,
    });
    try {
        const image = await readFile(outputPath);
        if (!Buffer.isBuffer(image) || image.length < 1024) {
            throw new Error('Native IQC renderer menghasilkan file gambar kosong atau terlalu kecil.');
        }
        return { success: true, image, mimeType: 'image/png' };
    } finally {
        await unlink(outputPath).catch(() => {});
    }
}

async function handler(m, { sock, text }) {
    try {
        const targetText = String(text || (m.quoted && m.quoted.text ? m.quoted.text : '')).trim();

        if (!targetText) {
            return m.reply(
                `🩷 *FITUR FAKE QUOTE iOS*\n\n` +
                `Ketik: ${m.prefix}iqc teks kamu\n` +
                `Atau reply pesan lalu ketik ${m.prefix}iqc`
            );
        }

        const timeStr = getMessageTime(m);
        await m.react('🕕');

        // Template ini memakai iqc-canvas yang memang dibuat untuk
        // tampilan chat WhatsApp iPhone: reaction bar + context menu.
        const generateIQC = getGenerateIQC();
        const renderOptions = {
            reactionEmojis: REACTION_EMOJIS,
            showPlusBtn: true,
        };
        let result;
        if (generateIQC) {
            try {
                result = await generateIQC(targetText, timeStr, renderOptions);
            } catch (canvasError) {
                console.warn('[iqc] N-API renderer failed; trying Android Bitmap/Canvas fallback:', canvasError?.message || canvasError);
                result = await generateNativeIQC(targetText, timeStr, renderOptions);
            }
        } else {
            result = await generateNativeIQC(targetText, timeStr, renderOptions);
        }

        if (!result?.success || !result.image) {
            throw new Error('Generator IQC tidak menghasilkan gambar.');
        }

        await sock.sendMessage(
            m.chat,
            { image: result.image, mimetype: 'image/png' },
            { quoted: m.quoted || m }
        );

        await m.react('✅');
    } catch (error) {
        console.error('[iqc error]:', error);
        await m.react('❌');
        await m.reply(
            `❌ *GAGAL MEMPROSES QUOTE*\n\n` +
            `Terjadi kesalahan saat membuat IQC. Coba jalankan npm install lalu restart bot.`
        );
    }
}

export { pluginConfig as config, handler, generateNativeIQC };
