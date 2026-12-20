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
  name: "toptrader",
  alias: [],
  category: "saham",
  description: 'Leaderboard investor Saham terkaya',
  usage: '.toptrader',
  example: '.toptrader',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const db = getDatabase();
  const state = getMarketState();
  const users = Object.entries(db.db?.data?.users || {});
  const ranks = users.map(([jid, u]) => {
    const s = u?.marketHoldings?.saham || {};
    const val = Object.entries(s).reduce((acc, [k, it]) => acc + (state.saham[k]?.price || 0) * (it.qty || 0), 0);
    return { jid, val };
  }).filter(x => x.val > 0).sort((a, b) => b.val - a.val).slice(0, 10);
  if (!ranks.length) return m.reply("🏆 Belum ada investor saham di papan peringkat.");
  const lines = ranks.map((r, i) => `│ ${i + 1}. @${r.jid.split("@")[0]} — *Rp${r.val.toLocaleString("id-ID")}*`);
  return m.reply(`╭─❖「 🏆 *TOP INVESTOR SAHAM* 」\n${lines.join("\n")}\n╰─────────────────────❖`, { mentions: ranks.map(r => r.jid) });

}

export { pluginConfig as config, handler };
