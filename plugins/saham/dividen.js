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
  name: "dividen",
  alias: [],
  category: "saham",
  description: 'Klaim dividen tunai dari saham yang kamu pegang (tiap 1 jam)',
  usage: '.dividen',
  example: '.dividen',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const state = getMarketState();
  const h = getUserHoldings(m.sender);
  const entries = Object.entries(h.saham);
  if (!entries.length) return m.reply("📈 Kamu belum memiliki saham untuk menerima dividen.");
  const cd = 60 * 60 * 1000;
  if (Date.now() - h.lastDividend < cd) {
    const rem = Math.ceil((cd - (Date.now() - h.lastDividend)) / 60000);
    return m.reply(`⏳ Dividen berikutnya bisa diklaim dalam *${rem} menit* lagi.`);
  }
  let payout = 0;
  for (const [sym, it] of entries) {
    const meta = STOCK_ASSETS[sym];
    const price = state.saham[sym]?.price || it.avgPrice;
    payout += Math.round(it.qty * price * (meta?.div || 0.015));
  }
  h.lastDividend = Date.now();
  saveUserHoldings(m.sender, h);
  getDatabase().updateKoin(m.sender, payout);
  return m.reply(`🎁 *DIVIDEN SAHAM CAIR!*\n> Total dividen dari ${entries.length} emiten: *+Rp${payout.toLocaleString("id-ID")} Koin*!`);

}

export { pluginConfig as config, handler };
