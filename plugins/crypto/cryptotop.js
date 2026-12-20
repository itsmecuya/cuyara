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
  name: "cryptotop",
  alias: [],
  category: "crypto",
  description: 'Leaderboard trader Crypto terkaya berdasarkan nilai dompet',
  usage: '.cryptotop',
  example: '.cryptotop',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const db = getDatabase();
  const state = getMarketState();
  const users = Object.entries(db.db?.data?.users || {});
  const ranks = users.map(([jid, u]) => {
    const c = u?.marketHoldings?.crypto || {};
    const val = Object.entries(c).reduce((acc, [s, it]) => acc + (state.crypto[s]?.price || 0) * (it.qty || 0), 0);
    return { jid, val };
  }).filter(x => x.val > 0).sort((a, b) => b.val - a.val).slice(0, 10);
  if (!ranks.length) return m.reply("🏆 Belum ada trader Crypto di papan peringkat.");
  const lines = ranks.map((r, i) => `│ ${i + 1}. @${r.jid.split("@")[0]} — *Rp${r.val.toLocaleString("id-ID")}*`);
  return m.reply(`╭─❖「 🏆 *TOP TRADER CRYPTO* 」\n${lines.join("\n")}\n╰─────────────────────❖`, { mentions: ranks.map(r => r.jid) });

}

export { pluginConfig as config, handler };
