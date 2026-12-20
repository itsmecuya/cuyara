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
  name: "elysprice",
  alias: [],
  category: "crypto",
  description: 'Cek harga & grafik cepat koin ELYS',
  usage: '.elysprice',
  example: '.elysprice',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const state = getMarketState();
  const meta = CRYPTO_ASSETS['ELYS'];
  const d = state.crypto['ELYS'];
  return m.reply(`${meta.icon} *${meta.name} (ELYS)*\n• Harga: *Rp${d.price.toLocaleString("id-ID")}* (${formatPct(d.price, d.prevPrice)})\n• Grafik: \`${sparkline(d.history)}\``);

}

export { pluginConfig as config, handler };
