/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getJpegThumb } from "../../src/lib/core/media.js";
import { fileTypeFromBuffer } from "file-type";
import fs from "fs";
import path from "path";
import te from "../../src/lib/core/error.js";
import { saluranCtx } from "../../src/lib/core/context.js";
import { generateWAMessage } from "@rexxhayanasi/elaina-baileys";

const pluginConfig = {
  name: "swgc",
  alias: ["statusgrup", "swgroup", "groupstory", "toswgc"],
  category: "owner",
  description: "Post Group Status/Story ke grup pilihan (border hijau)",
  usage: ".swgc <teks> atau reply media",
  example: ".swgc Halo semua!",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 0,
  isEnabled: true,
};

const pendingSwgc = new Map();

async function sendGroupStatus(sock, targetGroupId, rawContent) {
  let baseContent = {};
  if (rawContent.image) {
    baseContent = { image: rawContent.image, caption: rawContent.caption || "" };
  } else if (rawContent.video) {
    baseContent = { video: rawContent.video, caption: rawContent.caption || "" };
  } else if (rawContent.audio) {
    baseContent = {
      audio: rawContent.audio,
      mimetype: rawContent.mimetype || "audio/mpeg",
      ptt: rawContent.ptt || false,
    };
  } else if (rawContent.text) {
    baseContent = { text: rawContent.text };
  }

  const genMsg = await generateWAMessage(targetGroupId, baseContent, {
    userJid: sock.user.id,
    upload: sock.waUploadToServer,
  });

  const msgType = Object.keys(genMsg.message || {}).find(
    (k) => k.endsWith("Message") && k !== "senderKeyDistributionMessage",
  );

  const mediaMessage = {};
  if (msgType) {
    mediaMessage[msgType] = genMsg.message[msgType];
    const newContextInfo = {
      isGroupStatus: true,
      statusSourceType: rawContent.text
        ? 4
        : rawContent.audio
          ? 3
          : rawContent.video
            ? 1
            : 0,
      featureEligibilities: {
        canBeReshared: true,
        canReceiveMultiReact: false,
      },
      statusAttributions: [{ type: 10 }],
      statusAudienceMetadata: { audienceType: 1 },
    };

    if (mediaMessage[msgType].contextInfo) {
      Object.assign(mediaMessage[msgType].contextInfo, newContextInfo);
    } else {
      mediaMessage[msgType].contextInfo = newContextInfo;
    }
  }

  const payload = {
    groupStatusMessageV2: {
      message: mediaMessage,
    },
  };

  const messageId = genMsg.key.id;
  await sock.relayMessage(targetGroupId, payload, { messageId });
  return messageId;
}

async function handler(m, { sock }) {
  const args = m.args || [];
  const text = m.text || "";

  if (args[0] === "--confirm" && args[1]) {
    const targetGroupId = args[1];
    const pendingData = pendingSwgc.get(m.sender);

    if (!pendingData) {
      await m.reply(
        `⚠️ *Tidak ada data pending. Silakan kirim ulang media + .swgc*`,
      );
      return;
    }

    try {
      let groupName = "Grup";
      try {
        const meta = await sock.groupMetadata(targetGroupId);
        groupName = meta.subject;
      } catch {}

      await m.react("🕕");

      await sendGroupStatus(sock, targetGroupId, pendingData.rawContent);

      await m.reply(`✅ Berhasil up sw ke grup ${groupName}`);
      pendingSwgc.delete(m.sender);

      if (pendingData.tempFile && fs.existsSync(pendingData.tempFile)) {
        setTimeout(() => {
          try {
            fs.unlinkSync(pendingData.tempFile);
          } catch {}
        }, 5000);
      }
    } catch (error) {
      await m.reply(
        `❌ *ᴇʀʀᴏʀ*\n\n` + `> Gagal posting story.\n` + `> _${error.message}_`,
      );
    }
    return;
  }

  let rawContent = {};
  let buffer, ext, tempFile;
  const tempDir = path.join(process.cwd(), "storage", "temp");
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  if (
    m.quoted &&
    (m.quoted.isImage ||
      m.quoted.isVideo ||
      m.quoted.isAudio ||
      m.quoted.mimetype?.startsWith("audio"))
  ) {
    try {
      buffer = await m.quoted.download();
      if (!buffer) {
        await m.reply(`❌ Gagal mengambil media.`);
        return;
      }
      const fileType = await fileTypeFromBuffer(buffer);
      ext = fileType?.ext || "bin";
      tempFile = path.join(tempDir, `swgc_${Date.now()}.${ext}`);
      fs.writeFileSync(tempFile, buffer);

      if (m.quoted.isImage) {
        rawContent.image = buffer;
        rawContent.caption = text || "";
      } else if (m.quoted.isVideo) {
        rawContent.video = buffer;
        rawContent.caption = text || "";
      } else if (m.quoted.isAudio || m.quoted.mimetype?.startsWith("audio")) {
        rawContent.audio = buffer;
        rawContent.mimetype =
          fileType?.mime || m.quoted.mimetype || "audio/mpeg";
        rawContent.ptt = m.quoted.msg?.ptt || false;
      }
    } catch {
      await m.reply(te(m.prefix, m.command, m.pushName));
      return;
    }
  } else if (
    m.isImage ||
    m.isVideo ||
    m.isAudio ||
    m.mimetype?.startsWith("audio")
  ) {
    try {
      buffer = await m.download();
      if (!buffer) {
        await m.reply(`❌ Gagal mengambil media.`);
        return;
      }
      const fileType = await fileTypeFromBuffer(buffer);
      ext = fileType?.ext || "bin";
      tempFile = path.join(tempDir, `swgc_${Date.now()}.${ext}`);
      fs.writeFileSync(tempFile, buffer);

      if (m.isImage) {
        rawContent.image = buffer;
        rawContent.caption = text || "";
      } else if (m.isVideo) {
        rawContent.video = buffer;
        rawContent.caption = text || "";
      } else if (m.isAudio || m.mimetype?.startsWith("audio")) {
        rawContent.audio = buffer;
        rawContent.mimetype = fileType?.mime || m.mimetype || "audio/mpeg";
        rawContent.ptt = m.msg?.ptt || false;
      }
    } catch {
      await m.reply(te(m.prefix, m.command, m.pushName));
      return;
    }
  } else if (text && text.trim()) {
    rawContent.text = text;
    rawContent.font = 0;
    rawContent.backgroundColor = "#128C7E";
  } else {
    await m.reply(
      `⚠️ *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ*\n\n` +
        `> \`${m.prefix}swgc teks\` - Story teks\n` +
        `> Reply gambar/video/audio + \`${m.prefix}swgc\`\n` +
        `> Kirim gambar/video + caption \`${m.prefix}swgc\``,
    );
    return;
  }

  pendingSwgc.set(m.sender, {
    rawContent,
    tempFile,
    timestamp: Date.now(),
  });

  try {
    global.isFetchingGroups = true;
    const groups = await sock.groupFetchAllParticipating();
    global.isFetchingGroups = false;
    const groupList = Object.entries(groups);

    if (groupList.length === 0) {
      await m.reply(`⚠️ *Bot tidak berada di grup manapun.*`);
      return;
    }

    const groupRows = groupList.map(([id, meta]) => ({
      title: meta.subject || "Unknown Group",
      description: id,
      id: `${m.prefix}swgc --confirm ${id}`,
    }));

    const prefix = m.prefix || ".";
    const mediaType = rawContent.text
      ? "Teks"
      : rawContent.image
        ? "Gambar"
        : rawContent.video
          ? "Video"
          : rawContent.audio
            ? "Audio"
            : "Media";

    try {
      await getJpegThumb("swgc");
    } catch {}

    await sock.sendMessage(m.chat, {
      text:
        `📋 *ᴘɪʟɪʜ ɢʀᴜᴘ ᴜɴᴛᴜᴋ ᴘᴏsᴛ sᴛᴏʀʏ*\n\n` +
        `> Media: *${mediaType}*\n` +
        `> Total Grup: *${groupList.length}*\n\n` +
        `_Pilih grup dari daftar di bawah:_`,
      contextInfo: {
        ...saluranCtx(),
      },
      footer: "elysia MD",
      interactiveButtons: [
        {
          name: "single_select",
          buttonParamsJson: JSON.stringify({
            title: "🏠 Pilih Grup",
            sections: [
              {
                title: "Daftar Grup",
                rows: groupRows,
              },
            ],
          }),
        },
        {
          name: "quick_reply",
          buttonParamsJson: JSON.stringify({
            display_text: "❌ Batal",
            id: `${prefix}cancelswgc`,
          }),
        },
      ],
    });
  } catch (error) {
    await m.reply(
      `❌ *ᴇʀʀᴏʀ*\n\n` +
        `> Gagal mengambil daftar grup.\n` +
        `> _${error.message}_`,
    );
    if (tempFile && fs.existsSync(tempFile)) {
      try {
        fs.unlinkSync(tempFile);
      } catch {}
    }
    pendingSwgc.delete(m.sender);
  }
}

export { pluginConfig as config, handler, sendGroupStatus, pendingSwgc };
