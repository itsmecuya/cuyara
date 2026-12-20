/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { setVercelToken, vercelRequest } from "../../src/lib/features/elysia-vercel.js";

const pluginConfig = {
  name: "setvercel",
  alias: ["vercelset", "verceltoken"],
  category: "vercel",
  description: "Simpan dan verifikasi Vercel API Token milikmu",
  usage: ".setvercel <token>",
  example: ".setvercel xxxxxxxxxxxxxxxxxxxx",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

async function handler(m) {
  const token = String(m.text || "").trim();
  if (!token) {
    return m.reply(
      `▲ *SET VERCEL TOKEN*\n` +
      `> Ambil token di: https://vercel.com/account/tokens\n` +
      `> Lalu ketik: \`${m.prefix}setvercel <token_kamu>\`\n` +
      `_Disarankan kirim di chat pribadi agar token tetap aman._`
    );
  }

  await m.react("🕕");
  try {
    const data = await vercelRequest(token, "GET", "/v2/user");
    const u = data?.user || {};
    setVercelToken(m.sender, token);
    await m.react("✅");
    await m.reply(
      `╭─❖「 ▲ *VERCEL TOKEN TERVERIFIKASI* 」\n` +
      `│ 👤 Akun  : *${u.name || u.username || "-"}*\n` +
      `│ 📧 Email : ${u.email || "-"}\n` +
      `│ ✅ Status: Tersimpan ke akunmu (\`.mytoken\`)\n` +
      `╰─────────────────────❖`
    );
  } catch (err) {
    await m.react("❌");
    await m.reply(`❌ Token Vercel tidak valid: *${err.message}*`);
  }
}

export { pluginConfig as config, handler };
