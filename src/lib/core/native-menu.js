/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import config from "../../../config.js";
import { transformBufferOrPassThrough } from "../system/sharp-loader.js";
import { getJpegThumb } from "./media.js";

/** Send a one-wide-button Native Flow menu using the same buttonsMessage shape as .allmenu. */
export async function sendElysiaNativeMenu(sock, m, {
  buttonId = "pilihan_menu",
  sections = [],
  pickerTitle = "☰ Menu",
  contentText = "",
  footerText = "",
  address = "MENU CUYARA Assistant",
  thumbKey = "listmenu",
  thumbUrl = "",
} = {}) {
  const botName = config.bot?.name || "CUYARA Assistant";
  let thumbnail = null;
  if (thumbUrl && /^https?:\/\//.test(thumbUrl)) {
    try {
      const res = await fetch(thumbUrl);
      const raw = Buffer.from(await res.arrayBuffer());
      const out = await transformBufferOrPassThrough(raw, (sharp, buf) =>
        sharp(buf).rotate().resize(300, 300, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer(),
      );
      thumbnail = out.buffer;
    } catch {}
  }
  if (!thumbnail) thumbnail = await getJpegThumb(thumbKey);

  const paramsJson = JSON.stringify({ title: pickerTitle, sections });
  const contextInfo = {
    ...(m.sender ? { mentionedJid: [m.sender] } : {}),
    forwardingScore: 777,
    isForwarded: true,
    forwardedNewsletterMessageInfo: {
      newsletterJid: config.saluran?.id || "120363432723285710@newsletter",
      newsletterName: config.saluran?.name || botName,
      serverMessageId: 127,
    },
  };

  return sock.relayMessage(m.chat, {
    buttonsMessage: {
      buttons: [{
        buttonId,
        buttonText: { displayText: "☰ Menu" },
        type: 1,
        nativeFlowInfo: { name: "single_select", paramsJson },
      }],
      locationMessage: {
        name: `──「 ${botName} 」──`,
        address,
        ...(thumbnail ? { jpegThumbnail: thumbnail } : {}),
      },
      contentText,
      ...(footerText ? { footerText } : {}),
      contextInfo,
      headerType: 6,
      messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
    },
  }, {});
}
