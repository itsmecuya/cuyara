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
  name: "cryptoportfoliov3",
  alias: ['cwallet', 'walletcrypto'],
  category: "crypto",
  description: 'Lihat isi dompet Crypto & total profit/loss kamu',
  usage: '.cryptoportfolio',
  example: '.cryptoportfolio',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const state = getMarketState();
  const h = getUserHoldings(m.sender);
  const entries = Object.entries(h.crypto);
  if (!entries.length) return m.reply("🪙 Dompet Crypto kamu masih kosong.\n> Cek harga dengan `.cryptomarket` lalu beli pakai `.buycrypto`.");
  let totalVal = 0, totalCost = 0;
  const lines = entries.map(([sym, item]) => {
    const cur = state.crypto[sym]?.price || item.avgPrice;
    const val = cur * item.qty;
    const cost = item.avgPrice * item.qty;
    totalVal += val; totalCost += cost;
    const pnl = val - cost;
    const sign = pnl >= 0 ? "+" : "";
    return `│ ${CRYPTO_ASSETS[sym]?.icon || "🪙"} *${sym}* x${item.qty} → Rp${val.toLocaleString("id-ID")} (${sign}${pnl.toLocaleString("id-ID")})`;
  });
  const totalPnl = totalVal - totalCost;
  return m.reply(
    `╭─❖「 💼 *DOMPET CRYPTO KAMU* 」\n` +
    `${lines.join("\n")}\n` +
    `├───〔 *RINGKASAN* 〕\n` +
    `│ 💰 Nilai Aset : *Rp${totalVal.toLocaleString("id-ID")}*\n` +
    `│ 📊 Total P/L  : *${totalPnl >= 0 ? "+" : ""}Rp${totalPnl.toLocaleString("id-ID")}*\n` +
    `╰─────────────────────❖`
  );

}

export { pluginConfig as config, handler };
