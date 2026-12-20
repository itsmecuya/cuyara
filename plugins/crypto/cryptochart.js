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
  name: "cryptochart",
  alias: [],
  category: "crypto",
  description: 'Lihat grafik riwayat harga naik-turun koin (.cryptochart BTC)',
  usage: '.cryptochart BTC',
  example: '.cryptochart BTC',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const sym = String(m.text || "BTC").trim().toUpperCase();
  const meta = CRYPTO_ASSETS[sym];
  if (!meta) return m.reply(`Kode koin tidak dikenal. Tersedia: ${Object.keys(CRYPTO_ASSETS).join(", ")}`);
  const state = getMarketState();
  const d = state.crypto[sym];
  return m.reply(
    `╭─❖「 📊 *GRAFIK ${meta.icon} ${sym} (${meta.name})* 」\n` +
    `│ 💵 Harga Kini : *Rp${d.price.toLocaleString("id-ID")}*\n` +
    `│ 📈 Perubahan  : ${formatPct(d.price, d.prevPrice)}\n` +
    `│ 🔺 Tertinggi  : Rp${d.high.toLocaleString("id-ID")}\n` +
    `│ 🔻 Terendah   : Rp${d.low.toLocaleString("id-ID")}\n` +
    `│ 📉 Tren       : \`${sparkline(d.history)}\`\n` +
    `╰─────────────────────❖`
  );

}

export { pluginConfig as config, handler };
