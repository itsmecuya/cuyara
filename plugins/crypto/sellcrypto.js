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
  name: "sellcrypto",
  alias: ['jualcrypto'],
  category: "crypto",
  description: 'Jual aset Crypto dan cairkan profit Koin (.sellcrypto BTC 1)',
  usage: '.sellcrypto BTC 1',
  example: '.sellcrypto BTC 1',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const [sym, qty] = String(m.text || "").trim().split(/\s+/);
  if (!sym || !qty) return m.reply("Format: `.sellcrypto <KODE> <jumlah|all>`\nContoh: `.sellcrypto BTC 1` atau `.sellcrypto DOGE all`");
  const r = sellAsset(m.sender, "crypto", sym, qty.toLowerCase());
  if (!r.ok) return m.reply(`❌ ${r.msg}`);
  const pSign = r.profit >= 0 ? "+" : "";
  const pIcon = r.profit >= 0 ? "📈" : "📉";
  return m.reply(
    `╭─❖「 🪙 *JUAL CRYPTO BERHASIL* 」\n` +
    `│ ${r.icon} Aset    : *${r.sym}* (${r.name})\n` +
    `│ 📦 Terjual : *${r.qty} ${r.sym}* (Sisa: ${r.remaining})\n` +
    `│ 💰 Cair    : *+Rp${r.totalGain.toLocaleString("id-ID")} Koin*\n` +
    `│ ${pIcon} P/L     : *${pSign}Rp${r.profit.toLocaleString("id-ID")}*\n` +
    `╰─────────────────────❖`
  );

}

export { pluginConfig as config, handler };
