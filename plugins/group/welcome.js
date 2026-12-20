/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import moment from "moment-timezone";
import config from "../../config.js";
import { getDatabase } from "../../src/lib/data/database.js";
import { createWideDiscordCard } from "../../src/lib/core/welcome-card.js";
import { resolveAnyLidToJid } from "../../src/lib/core/lid.js";
import path from "path";
import fs from "fs";
import axios from "axios";
import te from "../../src/lib/core/error.js";
import { saluranCtx } from "../../src/lib/core/context.js";
import { getAssetBuffer } from "../../src/lib/core/media.js";
import { prepareWAMessageMedia, generateWAMessageFromContent } from "@rexxhayanasi/elaina-baileys";
function resolvePlaceholders(
  template,
  username,
  groupName,
  groupDesc,
  memberCount,
  groupOwner,
  prefix,
) {
  const now = moment().tz("Asia/Jakarta");
  const dayNames = {
    Sunday: "Minggu",
    Monday: "Senin",
    Tuesday: "Selasa",
    Wednesday: "Rabu",
    Thursday: "Kamis",
    Friday: "Jumat",
    Saturday: "Sabtu",
  };
  const dayId = dayNames[now.format("dddd")] || now.format("dddd");
  return template
    .replace(/{user}/gi, `@${username}`)
    .replace(/{number}/gi, username)
    .replace(/{group}/gi, groupName || "Grup")
    .replace(/{desc}/gi, groupDesc || "")
    .replace(/{count}/gi, memberCount?.toString() || "0")
    .replace(/{owner}/gi, groupOwner || "Admin")
    .replace(/{date}/gi, now.format("DD/MM/YYYY"))
    .replace(/{time}/gi, now.format("HH:mm"))
    .replace(/{day}/gi, dayId)
    .replace(/{bot}/gi, config.bot?.name || "elysia")
    .replace(/{prefix}/gi, prefix);
}
const pluginConfig = {
  name: "welcome",
  alias: ["wc"],
  category: "group",
  description: "Mengatur welcome message untuk grup",
  usage: ".welcome <on/off>",
  example: ".welcome on",
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: false,
  isAdmin: true,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};
// eslint-disable-next-line require-await
async function buildWelcomeMessage(
  participant,
  groupName,
  groupDesc,
  memberCount,
  customMsg = null,
  groupOwner = "",
  prefix = ".",
) {
  const greetings = [
    `Akhirnya datang juga`,
    `Selamat datang`,
    `Welcome`,
    `Halo`,
    `Hai`,
    `Yokoso~`,
    `Ohayou~`,
  ];
  const quotes = [
    `Jangan jadi silent reader ya!`,
    `Santai aja, anggap rumah sendiri!`,
    `Yuk langsung gas ngobrol!`,
    `Siap-siap rame bareng!`,
    `Jangan malu-malu, kita semua temen!`,
    `Kalau bingung mulai, nyapa aja dulu 😄`,
  ];
  const emojis = ["🎐", "🌸", "✨", "💫", "🪸", "🔥", "💖"];
  const headers = [
    `🎐 Ohayou~ minna-san!
Hari ini kita kedatangan tomodachi baru 🌱
Yuk sambut bareng-bareng~`,
    `🌸 Ohayou minna-san!
Satu teman baru akhirnya join ✨
Semoga betah dan langsung nimbrung ya~`,
    `✨ Ohayou~!
Tomodachi baru datang bawa vibes baru 💫
Yoroshiku ne~ mari seru-seruan bareng!`,
    `🪸 Ohayou minna-san!
Grup ini nambah satu keluarga lagi 🤍
Tanoshii jikan o issho ni sugoso ne~`,
  ];
  const greeting = greetings[Math.floor(Math.random() * greetings.length)];
  const quote = quotes[Math.floor(Math.random() * quotes.length)];
  const emoji = emojis[Math.floor(Math.random() * emojis.length)];
  const header = headers[Math.floor(Math.random() * headers.length)];
  const username = participant?.split("@")[0] || "User";
  const now = moment().tz("Asia/Jakarta");
  const dayNames = {
    Sunday: "Minggu",
    Monday: "Senin",
    Tuesday: "Selasa",
    Wednesday: "Rabu",
    Thursday: "Kamis",
    Friday: "Jumat",
    Saturday: "Sabtu",
  };
  const dayId = dayNames[now.format("dddd")] || now.format("dddd");
  if (customMsg) {
    return resolvePlaceholders(
      customMsg,
      username,
      groupName,
      groupDesc,
      memberCount,
      groupOwner,
      prefix,
    );
  }
  let msg = `👋🏻 *WELCOME MEMBER BARU* 👋🏻\n\n`;
  msg += `${header}\n`;
  msg += `${emoji} ${greeting}, *@${username}* 💫\n\n`;
  msg += `📌 *INFO GROUP*\n`;
  msg += `> 🏠 *Nama* : ${groupName}\n`;
  msg += `> 👥 *Member* : ${memberCount}\n`;
  msg += `> 📅 *Tanggal* : ${moment().tz("Asia/Jakarta").format("DD/MM/YYYY")}\n`;

  if (groupDesc) {
    msg += `\n📝 *Deskripsi*\n> ❝ ${groupDesc.slice(0, 120)}${groupDesc.length > 120 ? "..." : ""} ❞\n`;
  }

  msg += `\n✨ *Tips Hari Ini*\n> 「 ${quote} 」\n\n🌸 _Yoroshiku ne~ semoga betah ya!_ 🤍`;

  return msg;
}
async function sendWelcomeMessage(sock, groupJid, participant, groupMeta) {
  try {
    const db = getDatabase();
    const groupData = db.getGroup(groupJid);
    if (groupData?.welcome !== true) return false;
    const welcomeType = db.setting("welcomeType") || 1;
    const rawNum = (j) => String(j || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
    const rawLid = String(participant || "").endsWith("@lid") ? String(participant) : `${rawNum(participant)}@lid`;
    const partObj = (groupMeta?.participants || []).find(
      (p) => p.id === participant || p.id === rawLid || p.lid === rawLid || rawNum(p.id) === rawNum(participant)
    );
    const validPn = (j) => {
      if (!j || String(j).endsWith("@lid")) return "";
      const n = rawNum(j);
      return n && n.length <= 14 ? `${n}@s.whatsapp.net` : "";
    };
    let realParticipant =
      validPn(partObj?.phoneNumber) ||
      validPn(partObj?.jid) ||
      validPn(partObj?.id) ||
      validPn(resolveAnyLidToJid(participant, groupMeta?.participants || [])) ||
      "";
    if (!realParticipant) {
      try {
        const mapped = await sock.signalRepository?.lidMapping?.getPNForLID?.(rawLid);
        if (mapped) realParticipant = validPn(mapped);
      } catch {}
    }
    if (!realParticipant) realParticipant = String(participant || "").endsWith("@lid") ? String(participant) : rawLid;
    const memberCount = groupMeta?.participants?.length || 0;
    const groupName = groupMeta?.subject || "Grup";
    const dbUser = db.getUser(realParticipant) || db.getUser(participant) || {};
    let userName = realParticipant.endsWith("@lid")
      ? (dbUser.regName || dbUser.name || partObj?.notify || "Member Baru")
      : (realParticipant.split("@")[0] || "User");
    let ppUrl =
      config.thumbUrl?.ppKosong ||
      "https://cdn.zass.in/Mek743AGot.jpeg";
    const rawPpFn = sock._rawProfilePictureUrl || sock.profilePictureUrl.bind(sock);
    for (const j of [...new Set([realParticipant, participant].filter(Boolean))]) {
      try {
        const u = await rawPpFn(j, "image").catch(() => rawPpFn(j, "preview"));
        if (u) { ppUrl = u; break; }
      } catch {}
    }
    const text = await buildWelcomeMessage(
      realParticipant,
      groupMeta?.subject,
      groupMeta?.descOwner,
      memberCount,
      groupData?.welcomeMsg,
      groupMeta?.owner?.split("@")[0] || "",
      config.command?.prefix || ".",
    );
    const saluranId = config.saluran?.id || "120363432723285710@newsletter";
    const saluranName = config.saluran?.name || config.bot?.name || "CUYARA Assistant";
    if (welcomeType === 2) {
      const cardBody = groupData?.welcomeMsg
        ? resolvePlaceholders(
          groupData.welcomeMsg,
          userName,
          groupMeta?.subject,
          groupMeta?.desc,
          memberCount,
          groupMeta?.owner?.split("@")[0] || "",
          config.command?.prefix || ".",
        )
        : `Selamat datang di grup *${groupName}* 🎉\nMember ke-${memberCount}`;
      await sock.sendMessage(groupJid, {
        interactiveMessage: {
          body: {
            text: `👋 Welcome *@${userName}*`,
          },
          footer: { text: config.bot?.name || "CUYARA Assistant" },
          header: { title: "Welcome", hasMediaAttachment: false },
          carouselMessage: {
            cards: [
              {
                header: {
                  imageMessage: { url: ppUrl },
                },
                body: {
                  text: cardBody,
                },
                footer: { text: config.bot?.name || "CUYARA Assistant" },
                nativeFlowMessage: {
                  buttons: [
                    {
                      name: "quick_reply",
                      buttonParamsJson: JSON.stringify({
                        display_text: "👋 Halo @" + userName,
                        id: "hi",
                      }),
                    },
                  ],
                },
              },
            ],
            messageVersion: 1,
            carouselCardType: 1,
          },
          contextInfo: {
            ...saluranCtx(),
            mentionedJid: [realParticipant],
          },
        },
      });
    } else if (welcomeType === 3) {
      const textOnly = groupData?.welcomeMsg
        ? resolvePlaceholders(
          groupData.welcomeMsg,
          userName,
          groupMeta?.subject,
          groupMeta?.desc,
          memberCount,
          groupMeta?.owner?.split("@")[0] || "",
          config.command?.prefix || ".",
        )
        : `*Halo* @${userName} 👋\nSelamat datang di grup *${groupName}* 🌸`;
      await sock.sendMessage(groupJid, {
        text: textOnly,
        contextInfo: {
          ...saluranCtx(),
          mentionedJid: [realParticipant]
        },
      });
    } else if (welcomeType === 4) {
      await sock.sendText(groupJid, text, null, {
        mentions: [realParticipant],
        contextInfo: {
          ...saluranCtx(),
          mentionedJid: [realParticipant],
        },
      });
    } else if (welcomeType === 5) {
      await sock.sendPreview(
        groupJid,
        {
          caption: "https://welcome.guys " + text,
          url: "https://welcome.guys",
          title: `Welcome to ${groupName}`,
          description: `👋 Halo ${userName}!`,
          image: ppUrl,
          previewType: 0,
        },
        {
          contextInfo: {
            mentionedJid: [realParticipant],
          }
        }
      );
    } else if (welcomeType === 6) {
      await sock.sendMessage(groupJid, {
        image: getAssetBuffer("welcome"),
        caption: text,
        contextInfo: {
          mentionedJid: [realParticipant],
        }
      });
    } else if (welcomeType === 7) {
      const qFake = {
        key: {
          fromMe: false,
          participant: realParticipant,
          remoteJid: realParticipant
        },
        message: {
          conversation: `Halo semuanya! 👋`
        }
      };

      const media = await prepareWAMessageMedia({
        image: { url: ppUrl }
      }, { upload: sock.waUploadToServer });

      const msg = generateWAMessageFromContent(groupJid, {
        viewOnceMessage: {
          message: {
            messageContextInfo: {},
            interactiveMessage: {
              header: {
                title: "",
                subtitle: "",
                hasMediaAttachment: true,
                imageMessage: media.imageMessage
              },
              body: {
                text: text
              },
              footer: {
                text: config.bot?.name || "CUYARA Assistant"
              },
              contextInfo: {
                mentionedJid: [realParticipant],
                isForwarded: true,
                forwardingScore: 9
              },
              nativeFlowMessage: {
                buttons: [
                  {
                    name: "quick_reply",
                    buttonParamsJson: JSON.stringify({
                      display_text: "👋 Halo",
                      id: "hi"
                    })
                  }
                ]
              }
            }
          }
        }
      }, { quoted: qFake, userJid: sock.user.jid });

      await sock.relayMessage(groupJid, msg.message, {
        messageId: msg.key.id,
      });
    } else {
      let cardBuf = null;
      try {
        cardBuf = await createWideDiscordCard(
          userName,
          ppUrl,
          groupName,
          memberCount,
        );
      } catch (e) {
        console.error("[Welcome Canvas] Fallback ke teks:", e?.message || e);
      }
      if (cardBuf) {
        await sock.sendMessage(groupJid, {
          image: cardBuf,
          caption: text,
          contextInfo: {
            ...saluranCtx(),
            mentionedJid: [realParticipant],
          },
        });
      } else {
        await sock.sendMessage(groupJid, {
          text: text,
          mentions: [realParticipant],
        });
      }
    }
    return true;
  } catch (error) {
    console.error("Welcome Error:", error);
    return false;
  }
}
async function handler(m, { sock }) {
  const db = getDatabase();
  const args = m.args || [];
  const sub = args[0]?.toLowerCase();
  const sub2 = args[1]?.toLowerCase();
  const groupData = db.getGroup(m.chat) || {};
  const currentStatus = groupData.welcome === true;
  if (sub === "on" && sub2 === "all") {
    if (!m.isOwner) {
      return m.reply(config.messages.ownerOnly);
    }
    m.react("🕕");
    try {
      const groups = await sock.groupFetchAllParticipating();
      const groupIds = Object.keys(groups);
      let count = 0;
      for (const groupId of groupIds) {
        db.setGroup(groupId, { welcome: true });
        count++;
      }
      m.react("✅");
      return m.reply(
        `✅ *ᴡᴇʟᴄᴏᴍᴇ ɢʟᴏʙᴀʟ ᴏɴ*\n\n` +
        `> Welcome diaktifkan di *${count}* grup!`,
      );
    } catch (err) {
      m.react("☢");
      return m.reply(te(m.prefix, m.command, m.pushName));
    }
  }
  if (sub === "off" && sub2 === "all") {
    if (!m.isOwner) {
      return m.reply(config.messages.ownerOnly);
    }
    m.react("🕕");
    try {
      const groups = await sock.groupFetchAllParticipating();
      const groupIds = Object.keys(groups);
      let count = 0;
      for (const groupId of groupIds) {
        db.setGroup(groupId, { welcome: false });
        count++;
      }
      m.react("✅");
      return m.reply(
        `❌ *ᴡᴇʟᴄᴏᴍᴇ ɢʟᴏʙᴀʟ ᴏꜰꜰ*\n\n` +
        `> Welcome dinonaktifkan di *${count}* grup!`,
      );
    } catch (err) {
      m.react("☢");
      return m.reply(te(m.prefix, m.command, m.pushName));
    }
  }
  if (sub === "on") {
    if (currentStatus) {
      return m.reply(
        `⚠️ *ᴡᴇʟᴄᴏᴍᴇ ᴀʟʀᴇᴀᴅʏ ᴀᴄᴛɪᴠᴇ*\n\n` +
        `> Status: *✅ ON*\n` +
        `> Welcome sudah aktif di grup ini.\n\n` +
        `_Gunakan \`${m.prefix}welcome off\` untuk menonaktifkan._`,
      );
    }
    db.setGroup(m.chat, { welcome: true });
    return m.reply(
      `✅ *ᴡᴇʟᴄᴏᴍᴇ ᴀᴋᴛɪꜰ*\n\n` +
      `> Welcome message berhasil diaktifkan!\n` +
      `> Member baru akan disambut otomatis.\n\n` +
      `_Gunakan \`${m.prefix}setwelcome\` untuk custom pesan._`,
    );
  }
  if (sub === "off") {
    if (!currentStatus) {
      return m.reply(
        `⚠️ *ᴡᴇʟᴄᴏᴍᴇ ᴀʟʀᴇᴀᴅʏ ɪɴᴀᴄᴛɪᴠᴇ*\n\n` +
        `> Status: *❌ OFF*\n` +
        `> Welcome sudah nonaktif di grup ini.\n\n` +
        `_Gunakan \`${m.prefix}welcome on\` untuk mengaktifkan._`,
      );
    }
    db.setGroup(m.chat, { welcome: false });
    return m.reply(
      `❌ *ᴡᴇʟᴄᴏᴍᴇ ɴᴏɴᴀᴋᴛɪꜰ*\n\n` +
      `> Welcome message berhasil dinonaktifkan.\n` +
      `> Member baru tidak akan disambut.`,
    );
  }
  m.reply(
    `👋 *ᴡᴇʟᴄᴏᴍᴇ sᴇᴛᴛɪɴɢs*\n\n` +
    `> Status: *${currentStatus ? "✅ ON" : "❌ OFF"}*\n\n` +
    `\`\`\`━━━ ᴘɪʟɪʜᴀɴ ━━━\`\`\`\n` +
    `> \`${m.prefix}welcome on\` → Aktifkan\n` +
    `> \`${m.prefix}welcome off\` → Nonaktifkan\n` +
    `> \`${m.prefix}welcome on all\` → Global ON (owner)\n` +
    `> \`${m.prefix}welcome off all\` → Global OFF (owner)\n` +
    `> \`${m.prefix}setwelcome\` → Custom pesan\n` +
    `> \`${m.prefix}resetwelcome\` → Reset default`,
  );
}
export { pluginConfig as config, handler, sendWelcomeMessage };
