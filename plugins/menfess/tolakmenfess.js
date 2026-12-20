/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { cfg, store, saveStore, numOf } from "../../src/lib/features/menfess.js";

const pluginConfig = {
  name: "tolakmenfess",
  alias: [],
  category: "menfess",
  description: "Tolak semua menfess / buka kembali",
  usage: ".tolakmenfess",
  example: ".tolakmenfess",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  isAdmin: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

async function handler(m) {
  const c = cfg();
  const k = store();
  if (!c.on) return m.reply("Fitur menfess sedang dimatikan.");
  const me = numOf(m.sender);
  const aktif = !k.menfessBlock[me];
  if (aktif) k.menfessBlock[me] = true;
  else delete k.menfessBlock[me];
  saveStore();
  return m.reply(
    aktif
      ? "Oke, kamu tidak akan menerima menfess lagi.\nKetik perintah yang sama untuk membukanya kembali."
      : "Menfess untukmu dibuka lagi~",
  );
}

export { pluginConfig as config, handler };
