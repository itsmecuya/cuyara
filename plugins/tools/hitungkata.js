/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungkata",
  alias: ["wordcount"],
  category: "tools",
  description: "Hitung jumlah kata, karakter, baris, dan estimasi waktu baca",
  usage: ".hitungkata <teks>",
  example: ".hitungkata Halo dunia, ini adalah contoh teks.",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const txt = (m.text || m.quoted?.body || "").trim();
  if (!txt) return m.reply("✦ 「 📝 *HITUNG KATA* 」\n\n✧ Masukkan teks atau reply pesan dengan *.hitungkata*");
  const words = txt.split(/\s+/).filter(Boolean).length;
  const chars = txt.length;
  const noSpace = txt.replace(/\s/g, "").length;
  const lines = txt.split(/\n/).length;
  const readSec = Math.max(1, Math.ceil((words / 200) * 60));
  return m.reply(
    `✦ 「 📝 *STATISTIK TEKS* 」\n\n` +
    `✧ Jumlah Kata     : *${words}*\n` +
    `✧ Karakter        : *${chars}* (${noSpace} tanpa spasi)\n` +
    `✧ Baris           : *${lines}*\n` +
    `✧ Est. Waktu Baca : *±${readSec} detik*`
  );
}
export default { config: pluginConfig, handler };
