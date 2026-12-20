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
  name: "ihsg",
  alias: [],
  category: "saham",
  description: 'Cek indeks gabungan bursa saham Elysia (IHSG simulasi)',
  usage: '.ihsg',
  example: '.ihsg',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const state = getMarketState();
  const syms = Object.keys(STOCK_ASSETS);
  const curSum = syms.reduce((a, s) => a + state.saham[s].price, 0);
  const prevSum = syms.reduce((a, s) => a + state.saham[s].prevPrice, 0);
  const idx = (curSum / 20).toFixed(2);
  return m.reply(`╭─❖「 📊 *INDEKS BURSA ELYSIA (IHSG)* 」\n│ 📈 Poin Indeks : *${idx}*\n│ 🔄 Perubahan   : ${formatPct(curSum, prevSum)}\n│ 📰 Sentimen    : ${state.news}\n╰─────────────────────❖`);

}

export { pluginConfig as config, handler };
