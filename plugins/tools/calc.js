/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 Information 」·–———
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const pluginConfig = {
    name: "calc",
    alias: [],
    category: "tools",
    description: "calc <ekspresi>",
    usage: ".calc <ekspresi>",
    example: ".calc <ekspresi>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

/**
 * Small recursive-descent arithmetic parser.
 * Deliberately supports only decimal numbers, parentheses and + - * / %.
 * No eval/Function, identifiers, property access, or code execution.
 */
export function evaluateMathExpression(input) {
  const source = String(input ?? '');
  if (!source.trim() || source.length > 200) throw new Error('Ekspresi kosong atau terlalu panjang.');

  let index = 0;
  let tokens = 0;
  const skipSpaces = () => { while (/\s/.test(source[index] || '')) index++; };
  const countToken = () => {
    if (++tokens > 256) throw new Error('Terlalu banyak token.');
  };

  function parsePrimary() {
    skipSpaces();
    countToken();
    if (source[index] === '(') {
      index++;
      const value = parseExpression();
      skipSpaces();
      if (source[index] !== ')') throw new Error('Kurung tidak berpasangan.');
      index++;
      return value;
    }

    const match = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(source.slice(index));
    if (!match) throw new Error('Angka tidak valid.');
    index += match[0].length;
    const value = Number(match[0]);
    if (!Number.isFinite(value)) throw new Error('Angka tidak valid.');
    return value;
  }

  function parseUnary() {
    skipSpaces();
    if (source[index] === '+' || source[index] === '-') {
      countToken();
      const sign = source[index++] === '-' ? -1 : 1;
      return sign * parseUnary();
    }
    return parsePrimary();
  }

  function parseTerm() {
    let value = parseUnary();
    while (true) {
      skipSpaces();
      const op = source[index];
      if (op !== '*' && op !== '/' && op !== '%') break;
      countToken();
      index++;
      const right = parseUnary();
      if ((op === '/' || op === '%') && right === 0) throw new Error('Tidak bisa membagi dengan nol.');
      value = op === '*' ? value * right : op === '/' ? value / right : value % right;
      if (!Number.isFinite(value)) throw new Error('Hasil di luar batas angka.');
    }
    return value;
  }

  function parseExpression() {
    let value = parseTerm();
    while (true) {
      skipSpaces();
      const op = source[index];
      if (op !== '+' && op !== '-') break;
      countToken();
      index++;
      const right = parseTerm();
      value = op === '+' ? value + right : value - right;
      if (!Number.isFinite(value)) throw new Error('Hasil di luar batas angka.');
    }
    return value;
  }

  const result = parseExpression();
  skipSpaces();
  if (index !== source.length) throw new Error('Karakter atau operator tidak didukung.');
  return result;
}

async function handler(m, { text }) {
  if (!text) {
    return m.reply(
      `🧮 *KALKULATOR PINTAR ${global.namebot}*\n\n` +
      `Contoh penggunaan:\n` +
      `• *.calc 50 * 20*\n` +
      `• *.calc 1000 / 4 + 150*\n` +
      `• *.kalkulator (25 + 75) * 5*`
    )
  }

  const expression = String(text).trim();
  try {
    const result = evaluateMathExpression(expression);
    await m.reply(
      `╭─── ୨୧ KALKULATOR ୨୧ ───╮\n` +
      `│ ૮₍˶ᵔ ᵕ ᵔ˶₎ა hasil hitung!\n` +
      `╰─────────────────────────╯\n\n` +
      `୨ৎ Soal  : *${expression}*\n` +
      `୨ৎ Hasil : *${result.toLocaleString('id-ID')}*`
    )
  } catch {
    await m.reply('❌ Ekspresi matematika tidak valid. Gunakan angka, +, -, *, /, %, dan tanda kurung.')
  }
}

export { pluginConfig as config, handler }
