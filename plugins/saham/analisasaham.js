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
  name: "analisasaham",
  alias: [],
  category: "saham",
  description: 'Analisa teknikal singkat (Bullish/Bearish) untuk emiten saham',
  usage: '.analisasaham BBCA',
  example: '.analisasaham BBCA',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const sym = String(m.text || "BBCA").trim().toUpperCase();
  const meta = STOCK_ASSETS[sym];
  if (!meta) return m.reply(`Kode saham tidak dikenal. Tersedia: ${Object.keys(STOCK_ASSETS).join(", ")}`);
  const d = getMarketState().saham[sym];
  const signal = d.price < meta.base * 0.94 ? "🟢 *BUY (Diskon)*" : d.price > meta.base * 1.08 ? "🔴 *TAKE PROFIT*" : "🟡 *HOLD (Netral)*";
  return m.reply(`📊 *ANALISA ${sym} (${meta.name})*\n• Harga: Rp${d.price.toLocaleString("id-ID")} (Base: Rp${meta.base.toLocaleString("id-ID")})\n• Rekomendasi: ${signal}\n• Grafik: \`${sparkline(d.history)}\``);

}

export { pluginConfig as config, handler };
