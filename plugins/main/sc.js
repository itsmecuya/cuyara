/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from "axios";
import { runMenuLoading } from "../../src/lib/core/menu-loading.js";
import { Button } from "../../src/lib/core/builder.js";

const SC_THUMB_URL = "https://cdn.zass.in/MN4N0k9J0E.jpeg";
const WEB_URL = "https://github.com/itsme-cuya";

const pluginConfig = {
  name: "sc",
  alias: ["script"],
  category: "main",
  description: "Link script bot CUYARA Automation",
  usage: ".sc",
  example: ".sc",
  isPremium: false,
  isOwner: false,
  isBanned: false,
  isAdmin: false,
  cooldown: 10,
  energi: 0,
  isBotAdmin: false,
  isEnabled: true,
};

async function handler(m, { sock }) {
  await runMenuLoading(sock, m.chat, "script CUYARA Automation");

  const caption =
    `🔥 *SC CUYARA Automation* 🔥\n\n` +
    `Ada di sini! Pencet tombol di bawah ini untuk melihat script / channel CUYARA Automation.\n\n` +
    `╭─〔 *CUYARA Automation* 〕\n` +
    `│ 👤 User : @${String(m.sender || "").split("@")[0]}\n` +
    `│ ⚡ Status : Online\n` +
    `╰───────────────`;

  const scThumb = await axios
    .get(SC_THUMB_URL, { responseType: "arraybuffer", timeout: 10000 })
    .then((r) => Buffer.from(r.data))
    .catch(() => null);

  const btn = new Button(sock)
    .setBody(caption)
    .setFooter("script - CUYARA Automation")
    .setContextInfo({
      mentionedJid: m.sender ? [m.sender] : [],
    })
    .addUrl("get script", WEB_URL, false, {
      merchant_url: WEB_URL,
    });

  if (scThumb) {
    btn.setImage(scThumb);
  }

  return await btn.send(m.chat, { quoted: m.raw || m });
}

export { pluginConfig as config, handler };
