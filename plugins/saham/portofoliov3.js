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
  name: "portofoliov3",
  alias: ['portosaham'],
  category: "saham",
  description: 'Lihat portofolio Saham & total profit/loss kamu',
  usage: '.portofolio',
  example: '.portofolio',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const state = getMarketState();
  const h = getUserHoldings(m.sender);
  const entries = Object.entries(h.saham);
  if (!entries.length) return m.reply("📈 Portofolio Saham kamu masih kosong.\n> Cek bursa dengan `.sahammarket` lalu beli pakai `.buysaham`.");
  let totalVal = 0, totalCost = 0;
  const lines = entries.map(([sym, item]) => {
    const cur = state.saham[sym]?.price || item.avgPrice;
    const val = cur * item.qty;
    const cost = item.avgPrice * item.qty;
    totalVal += val; totalCost += cost;
    const pnl = val - cost;
    return `│ ${STOCK_ASSETS[sym]?.icon || "📈"} *${sym}* x${item.qty} lot → Rp${val.toLocaleString("id-ID")} (${pnl >= 0 ? "+" : ""}${pnl.toLocaleString("id-ID")})`;
  });
  const totalPnl = totalVal - totalCost;
  return m.reply(
    `╭─❖「 💼 *PORTOFOLIO SAHAM KAMU* 」\n` +
    `${lines.join("\n")}\n` +
    `├───〔 *RINGKASAN* 〕\n` +
    `│ 💰 Nilai Portofolio : *Rp${totalVal.toLocaleString("id-ID")}*\n` +
    `│ 📊 Total P/L        : *${totalPnl >= 0 ? "+" : ""}Rp${totalPnl.toLocaleString("id-ID")}*\n` +
    `╰─────────────────────❖`
  );

}

export { pluginConfig as config, handler };
