/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import * as baileys from "@rexxhayanasi/elaina-baileys";
import pb from "protobufjs/minimal.js";

const Reader = pb.Reader || pb.default?.Reader;
const proto = baileys.proto || baileys.WAProto || baileys.default?.proto;

function scanUnknownField(buf, start, end, targetFieldNum) {
  if (!Reader || !buf || end <= start) return null;
  try {
    const r = new Reader(buf);
    r.pos = start;
    while (r.pos < end) {
      const tag = r.uint32();
      const fieldNo = tag >>> 3;
      const wireType = tag & 7;
      if (fieldNo === targetFieldNum && wireType === 2) {
        const len = r.uint32();
        const sliceStart = r.pos;
        const sliceEnd = r.pos + len;
        if (sliceEnd <= end) {
          return buf.subarray(sliceStart, sliceEnd);
        }
        return null;
      }
      r.skipType(wireType);
    }
  } catch {}
  return null;
}

export function patchAudioStickerProto(p = proto) {
  const M = p?.Message;
  if (!M || M.__audioStickerDecodePatchedV4) return;

  // 1. StickerMessage: encode + fromObject + decode (field 26 / tag 210 = audioMessage)
  if (M.StickerMessage) {
    if (!M.__audioStickerPatchedV3) {
      const prevStickerEncode = M.StickerMessage.encode;
      M.StickerMessage.encode = function (message, writer) {
        const audio = message?.audioMessage;
        if (audio && Object.prototype.hasOwnProperty.call(message, "audioMessage")) {
          delete message.audioMessage;
        }
        const w = prevStickerEncode.call(this, message, writer);
        if (audio && M.AudioMessage) {
          message.audioMessage = audio;
          M.AudioMessage.encode(audio, w.uint32(210).fork()).ldelim();
        }
        return w;
      };

      if (typeof M.StickerMessage.fromObject === "function") {
        const prevStickerFromObj = M.StickerMessage.fromObject;
        M.StickerMessage.fromObject = function (object) {
          const msg = prevStickerFromObj.call(this, object);
          if (object?.audioMessage) {
            msg.audioMessage = M.AudioMessage?.fromObject
              ? M.AudioMessage.fromObject(object.audioMessage)
              : object.audioMessage;
          }
          return msg;
        };
      }
    }

    if (typeof M.StickerMessage.decode === "function" && M.AudioMessage?.decode) {
      const prevStickerDecode = M.StickerMessage.decode;
      M.StickerMessage.decode = function (reader, length) {
        const r = reader instanceof Reader ? reader : Reader.create(reader);
        const startPos = r.pos;
        const msg = prevStickerDecode.call(this, r, length);
        const endPos = r.pos;
        if (!msg.audioMessage && r.buf) {
          const audioBytes = scanUnknownField(r.buf, startPos, endPos, 26);
          if (audioBytes && audioBytes.length) {
            try {
              msg.audioMessage = M.AudioMessage.decode(audioBytes);
            } catch {}
          }
        }
        return msg;
      };
    }
  }

  // 2. Message: encode + fromObject + decode (field 134 / tag 1074 = audioStickerMessage)
  if (!M.__audioStickerPatchedV3) {
    const prevMsgEncode = M.encode;
    M.encode = function (message, writer) {
      const asm = message?.audioStickerMessage;
      if (asm) {
        if (Object.prototype.hasOwnProperty.call(message, "stickerMessage")) {
          delete message.stickerMessage;
        }
        if (Object.prototype.hasOwnProperty.call(message, "audioStickerMessage")) {
          delete message.audioStickerMessage;
        }
      }
      const w = prevMsgEncode.call(this, message, writer);
      if (asm && M.FutureProofMessage) {
        message.audioStickerMessage = asm;
        M.FutureProofMessage.encode(asm, w.uint32(1074).fork()).ldelim();
      }
      return w;
    };

    if (typeof M.fromObject === "function") {
      const prevMsgFromObj = M.fromObject;
      M.fromObject = function (object) {
        const msg = prevMsgFromObj.call(this, object);
        if (object?.audioStickerMessage) {
          const inner =
            object.audioStickerMessage.message || object.audioStickerMessage;
          if (
            inner?.stickerMessage &&
            object.audioStickerMessage.message?.stickerMessage?.audioMessage
          ) {
            inner.stickerMessage.audioMessage =
              object.audioStickerMessage.message.stickerMessage.audioMessage;
          }
          msg.audioStickerMessage = { message: inner };
          delete msg.stickerMessage;
          if (inner) {
            Object.setPrototypeOf(msg, inner);
          }
        }
        return msg;
      };
    }
  }

  if (typeof M.decode === "function" && M.FutureProofMessage?.decode) {
    const prevMsgDecode = M.decode;
    M.decode = function (reader, length) {
      const r = reader instanceof Reader ? reader : Reader.create(reader);
      const startPos = r.pos;
      const msg = prevMsgDecode.call(this, r, length);
      const endPos = r.pos;
      if (!msg.audioStickerMessage && r.buf) {
        const asmBytes = scanUnknownField(r.buf, startPos, endPos, 134);
        if (asmBytes && asmBytes.length) {
          try {
            const fp = M.FutureProofMessage.decode(asmBytes);
            msg.audioStickerMessage = fp;
            if (!msg.stickerMessage && fp?.message?.stickerMessage) {
              msg.stickerMessage = fp.message.stickerMessage;
            }
          } catch {}
        }
      }
      return msg;
    };
  }

  M.__audioStickerPatchedV3 = true;
  M.__audioStickerDecodePatchedV4 = true;
}

export function ensureAudioStickerProtoPatched() {
  patchAudioStickerProto(proto);
  if (baileys?.default?.proto) patchAudioStickerProto(baileys.default.proto);
}

// Auto-patch saat modul di-import (startup)
ensureAudioStickerProtoPatched();
