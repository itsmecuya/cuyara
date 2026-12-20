/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "bagikelompok",
  alias: [],
  category: "tools",
  description: "Bagi daftar nama menjadi N kelompok secara acak dan merata",
  usage: ".bagikelompok <jumlah_kelompok> | nama1, nama2, nama3, ...",
  example: ".bagikelompok 2 | Andi, Budi, Citra, Dina, Eko, Fani",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [nRaw, listRaw] = (m.text || "").split("|").map(s => (s || "").trim());
  const n = parseInt(nRaw);
  const names = (listRaw || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!n || n < 2 || names.length < n) {
    return m.reply("✦ 「 👥 *BAGI KELOMPOK* 」\n\n✧ Format: *.bagikelompok <jumlah> | nama1, nama2, ...*");
  }
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  const groups = Array.from({ length: n }, () => []);
  names.forEach((nm, idx) => groups[idx % n].push(nm));
  let txt = `✦ 「 👥 *HASIL PEMBAGIAN ${n} KELOMPOK* 」\n\n`;
  groups.forEach((g, i) => { txt += `✧ *Kelompok ${i + 1}:* ${g.join(", ")}\n`; });
  return m.reply(txt.trim());
}
export default { config: pluginConfig, handler };
