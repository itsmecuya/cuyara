/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "proses",
  alias: ["p"],
  category: "store",
  description: "Kirim status transaksi sedang diproses (reply pesan buyer)",
  usage: ".proses [catatan]",
  example: ".proses Panel 4GB sedang dibuat",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const catatan = (m.text || "").trim() || m.quoted?.body || "Pesanan sedang diproses";
  const buyer = m.quoted?.sender || m.sender;
  const buyerNum = String(buyer || "").split("@")[0];
  const now = new Date();
  const tgl = now.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "long", year: "numeric" });
  const jam = now.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });

  return m.reply(
    `╭─❖「 ⏳ *TRANSAKSI DIPROSES* 」\n` +
    `│ 👤 Buyer   : @${buyerNum}\n` +
    `│ 📅 Tanggal : ${tgl}\n` +
    `│ 🕒 Jam     : ${jam} WIB\n` +
    `│ 📝 Catatan : ${catatan}\n` +
    `│ 📌 Status  : *PENDING / PROSES*\n` +
    `╰─────────────────────❖\n` +
    `_Mohon ditunggu sebentar ya, pesanan sedang dikerjakan!_`,
    { mentions: buyer?.includes("@") ? [buyer] : [] }
  );
}

export default { config: pluginConfig, handler };
