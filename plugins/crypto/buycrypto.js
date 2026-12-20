/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { CRYPTO_ASSETS, STOCK_ASSETS, getMarketState, formatPct, sparkline, getUserHoldings, saveUserHoldings, buyAsset, sellAsset } from "../../src/lib/features/elysia-market.js";
import { getDatabase } from "../../src/lib/data/database.js";
const pluginConfig = {
  name: "buycrypto",
  alias: ['belicrypto'],
  category: "crypto",
  description: 'Beli aset Crypto pakai Koin (.buycrypto BTC 1 atau all)',
  usage: '.buycrypto BTC 1',
  example: '.buycrypto BTC 1',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const [sym, qty] = String(m.text || "").trim().split(/\s+/);
  if (!sym || !qty) return m.reply("Format: `.buycrypto <KODE> <jumlah|all>`\nContoh: `.buycrypto BTC 1` atau `.buycrypto DOGE all`");
  const r = buyAsset(m.sender, "crypto", sym, qty.toLowerCase());
  if (!r.ok) return m.reply(`❌ ${r.msg}`);
  return m.reply(
    `╭─❖「 🪙 *BELI CRYPTO BERHASIL* 」\n` +
    `│ ${r.icon} Aset    : *${r.sym}* (${r.name})\n` +
    `│ 📦 Jumlah  : *${r.qty} ${r.sym}*\n` +
    `│ 💵 Harga   : Rp${r.price.toLocaleString("id-ID")}\n` +
    `│ 💰 Total   : *Rp${r.totalCost.toLocaleString("id-ID")} Koin*\n` +
    `│ 📊 Total Punya: *${r.newQty} ${r.sym}* (Avg Rp${r.newAvg.toLocaleString("id-ID")})\n` +
    `╰─────────────────────❖`
  );

}

export { pluginConfig as config, handler };
