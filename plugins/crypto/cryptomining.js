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
  name: "cryptomining",
  alias: [],
  category: "crypto",
  description: 'Mining Crypto gratis setiap 10 menit untuk dapat token ELYS/Koin',
  usage: '.cryptomining',
  example: '.cryptomining',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const h = getUserHoldings(m.sender);
  const cd = 10 * 60 * 1000;
  if (Date.now() - h.lastMining < cd) {
    const rem = Math.ceil((cd - (Date.now() - h.lastMining)) / 60000);
    return m.reply(`⛏️ Mesin mining masih dingin! Tunggu *${rem} menit* lagi.`);
  }
  const db = getDatabase();
  const reward = 1500 + Math.floor(Math.random() * 3500);
  h.lastMining = Date.now();
  saveUserHoldings(m.sender, h);
  db.updateKoin(m.sender, reward);
  db.updateExp(m.sender, 200);
  return m.reply(`⛏️ *MINING BERHASIL!*\n> Kamu menambang blok baru dan mendapat *+Rp${reward.toLocaleString("id-ID")} Koin* & *+200 EXP*!`);

}

export { pluginConfig as config, handler };
