/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import apikey from "./apikey.js";
import messageGroup from "./message-group.js";
import message from "./message.js";
import payment from "./payment.js";
import pterodactyl from "./pterodactyl.js";
import thumbnail from "./thumbnail.js";

// Digabung ke config.js lewat spread
export default {
  ...apikey,
  ...messageGroup,
  ...message,
  ...payment,
  ...pterodactyl,
  ...thumbnail,
};
