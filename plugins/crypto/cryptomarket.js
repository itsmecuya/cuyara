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
  name: "cryptomarket",
  alias: ['cmarket', 'pasarcrypto'],
  category: "crypto",
  description: 'Lihat harga live 10 aset Crypto yang naik turun otomatis',
  usage: '.cryptomarket',
  example: '.cryptomarket',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const state = getMarketState();
  const rows = Object.entries(CRYPTO_ASSETS).map(([sym, meta]) => {
    const d = state.crypto[sym];
    return `│ ${meta.icon} *${sym}* : Rp${d.price.toLocaleString("id-ID")}  (${formatPct(d.price, d.prevPrice)})\n│    Grafik: \`${sparkline(d.history)}\``;
  });
  return m.reply(
    `╭─❖「 🪙 *ELYSIA CRYPTO MARKET* 」\n` +
    `${rows.join("\n")}\n` +
    `├───〔 *BERITA PASAR* 〕\n` +
    `│ ${state.news}\n` +
    `╰─────────────────────❖\n` +
    `_Beli: \`.buycrypto BTC 1\` | Jual: \`.sellcrypto BTC 1\`_`
  );

}

export { pluginConfig as config, handler };
