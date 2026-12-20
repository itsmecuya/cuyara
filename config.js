/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import settings from "./src/settings/index.js";
import thumbnailSettings from "./src/settings/thumbnail.js";
const { thumbUrl, thumbSize } = thumbnailSettings;
import {
  attachHelpers,
  isOwner,
  isPartner,
  isPremium,
  isBanned,
  setBotNumber,
  isSelf,
  getOwnerName,
} from "./src/helper.js";
import { sanitizeOwnerList, DEVELOPER_NUMBERS } from "./src/lib/core/roles.js";

//  utamakan baca object config sampai bawah
const config = {
  owner: {
    name: "SURYA ALFARIZKY", // Nama owner/developer bawaan
    number: sanitizeOwnerList(["628172300004", "08172300004"]), // Format internasional kanonis (tanpa + atau 0)
  },
  developerNumbers: [...DEVELOPER_NUMBERS],

  session: {
    pairingNumber: "", // Kosongkan agar terminal meminta nomor WhatsApp saat startup
    usePairingCode: true, // true = Pairing Code, false = QR Code
    folderName: "session", // Folder session di dalam ./storage
    compact: true, // true = key session digabung per tipe (folder session hanya beberapa file)
    autoClear: {
      enabled: true, // true = cache session yang aman dibuang dibersihkan otomatis (login & sesi chat tetap aman)
      intervalMinutes: 60, // Jeda pembersihan, satuan MENIT
    },
    backup: {
      keep: 3, // Backup MANUAL (.backupsession): jumlah backup terakhir yang disimpan
    },
  },

  bot: {
    name: "CUYARA Pro", // Nama aplikasi/bot
    version: "1.0.0", // Version Name
    versionCode: 1, // Version Code
    applicationId: "com.cuyara.pro", // Android Application ID
    developer: "SURYA ALFARIZKY @ITSME.CUYA", // Nama developer
  },

  info: {
    website: "https://itsmecuya.web.id",
    grupwa: "https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d",
  },

  // Pengaturan thumbnail dipisahkan ke ./src/settings/thumbnail.js (disambungkan di sini)
  thumbUrl,
  thumbSize,

  // Default instalasi baru selalu #self (hanya bot/paired/owner/developer)
  mode: "self",

  // Prefix fleksibel case-insensitive (@ ! # . , + tanpa prefix untuk command terdaftar)
  command: {
    prefix: ".",
    prefixes: ["@", "!", "#", ".", ","],
    noPrefix: true,
    caseSensitive: false,
  },

  vercel: {
    // ambil token vercel: https://vercel.com/account/tokens
    token: "", // Vercel Token untuk fitur deploy ( Kalau .deploy mau work, ini wajib di isi )
  },

  // Pengaturan sistem limit global: false = tanpa limit (bebas), true = ada limit
  limit: true,

  energi: {
    enabled: true, // Jika true (dan config.limit !== false), sistem energi/limit akan bekerja
    default: 200,
    premium: -1,
    owner: -1,
  },

  // Pengaturan fitur menfess (kirim pesan anonim, hanya lewat chat pribadi bot)
  menfess: {
    on: true, // false = fitur menfess dimatikan total
    maxPanjang: 800, // Maks karakter per pesan
    maxPerHari: 30, // Maks menfess yang boleh dikirim per user per hari (WIB)
    maxBalasPerHari: 30, // Maks balasan per user per hari
    maxPerTujuan: 10, // Maks menfess ke satu nomor yang sama per hari
    jedaDetik: 15, // Jeda antar pengiriman/balasan (detik)
    biayaEnergi: 1, // Energi yang terpakai per menfess baru (0 = gratis). Premium/owner bebas
    kedaluwarsaJam: 72, // Menfess tidak bisa dibalas lagi kalau tanpa aktivitas selama ini
    simpanHari: 14, // Menfess lama dihapus otomatis dari database setelah sekian hari
    laporBan: 3, // Pengirim otomatis diban menfess setelah dilaporkan sekian kali
    blokirLink: true, // Tolak pesan yang mengandung link
    blokirNomor: true, // Tolak pesan yang mengandung nomor telepon
    kataTerlarang: [], // Daftar kata yang ditolak, contoh: ["kata1", "kata2"]
  },

  sticker: {
    packname: "CUYARA 08172300004", // Nama pack sticker
    author: "SURYA ALFARIZKY @ITSME.CUYA", // Author sticker
  },

  saluran: {
    id: "120363432723285710@newsletter", // ID saluran utama CUYARA Automation
    name: "CUYARA Automation", // Nama saluran
    link: "https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d", // Link saluran (isi link channel kamu)
  },

  features: {
    antiCall: false, // Jika true, bot akan menolak panggilan masuk
    blockIfCall: false, // Jika true, bot akan memblokir nomor yang menelpon bot
    autoTyping: false,
    autoRead: false,
    autoStory: {
      autoReadStatus: true,
      autoLikeStatus: false,
      downloadMediaStatus: true,
      blacklist: [],
      whitelist: [],
      emojis: ["💚", "👍", "🙏"],
      language: "id",
    },
    logMessage: true,
    dailyLimitReset: true,
    smartTriggers: false,
  },

  registration: {
    enabled: false, // Default: user tidak wajib mendaftar sebelum menggunakan bot
    rewards: {
      energi: 300,
      exp: 3000,
    },
  },

  welcome: { defaultEnabled: false },
  goodbye: { defaultEnabled: false },

  ui: {
    replyVariant: 4,
  },

  database: {
    path: "./database/main",
    autoClearCache: {
      enabled: true, // true = folder database/cache dibersihkan otomatis tiap interval (database utama tetap aman)
      intervalMinutes: 60, // Jeda pembersihan otomatis, satuan MENIT (sama seperti session.autoClear)
    },
  },
  backup: { enabled: false, intervalHours: 24, retainDays: 7 },
  scheduler: { resetHour: 0, resetMinute: 0 },
  errorTemplate: `waduhh Kayaknya command \`{prefix}{command}\` lagi ada kendala`,

  // Dev mode settings (auto-enabled jika NODE_ENV=development)
  dev: {
    enabled: process.env.NODE_ENV === "development",
    watchPlugins: true, // Hot reload plugins (SAFE)
    watchSrc: false, // DISABLED - src reload causes connection conflict 440
    debugLog: false, // Show stack traces
  },

  // Bagian yang dipisah ke src/settings (apikey, messages, payment, pterodactyl, dll)
  ...settings,
};

attachHelpers(config);

const getConfig = () => config;

export default config;
export {
  config,
  getConfig,
  isOwner,
  isPartner,
  isPremium,
  isBanned,
  setBotNumber,
  isSelf,
  getOwnerName,
};
