/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
// Bagian config: thumbnail
export default {
  thumbUrl: {
    // Thumbnail kecil per fungsi pesan (terpisah)
   small: "https://images.wallpaperscraft.com/image/single/girl_eyes_flowers_571986_3415x3415.jpg",
    quoted: "https://images.wallpaperscraft.ru/image/single/devushka_bant_sakura_959997_3840x2160.jpg",
    location: "https://images.wallpaperscraft.com/image/single/girl_hair_sky_986021_1280x1280.jpg",
    fakeQuoted: "https://cdn.theanimegallery.com/theanimegallery/12d5ebaf-239e-40e2-959d-392bf439bdde-anime-laptop-wallpaper.webp",
    reply: "https://ucc.alicdn.com/pic/developer-ecology/mkefwdpp3igiw_97067750fdab407f839307544cc4899e.png",
    sewa: "https://image.tensorartassets.com/cdn-cgi/image/anim%3Dtrue%2Cplain%3Dfalse%2Cw%3D2048%2Cf%3Djpeg%2Cq%3D85/posts/images/664085515707879596/7da7dd55-9f91-40cf-b813-fd62ab0dbfc8.png",
    ppKosong: "https://cdn.animepfp.app/images/juvia-lockser-pfp-dark-shy-simple-bg-2yey-hj36do.webp",

    // Gambar menu
    menu: "https://images.wallpaperscraft.ru/image/single/devushka_bant_sakura_959997_3840x2160.jpg",
    allmenu: "https://image.cdn2.seaart.me/2023-08-24/15229644770924549/f26780eaf792c30c9e8463208534adc561478ff9_high.webp",

    // Gambar sambutan grup
    welcome: "https://images.wallpaperscraft.com/image/single/girl_eyes_flowers_571986_3415x3415.jpg",
    goodbye: "https://images.wallpaperscraft.com/image/single/girl_hair_sky_986021_1280x1280.jpg",

    // Gambar pendaftaran
    daftar: "https://ucc.alicdn.com/pic/developer-ecology/mkefwdpp3igiw_97067750fdab407f839307544cc4899e.png",
  },

  // Latar canvas = file jpg lokal (tanpa URL).
  // Tetap gunakan file lokal yang sudah ada.
  thumbFile: {
    levelup: "src/assets/thumbs/levelup.jpg",
    boostexp: "src/assets/thumbs/boostexp.jpg",
    leaderboard: "src/assets/thumbs/leaderboard.jpg",
    toplevel: "src/assets/thumbs/toplevel.jpg",
    ranklist: "src/assets/thumbs/ranklist.jpg",
  },

  // Ukuran (px) latar canvas. Gambar jpg apa pun otomatis di-crop "cover" ke ukuran ini,
  // tapi paling bagus kalau file jpg-nya dibuat dengan ukuran persis seperti di bawah.
  thumbSize: {
    levelup: { width: 1200, height: 630 }, // kartu landscape: avatar + angka level
    boostexp: { width: 1200, height: 630 }, // kartu landscape: avatar + EXP didapat
    leaderboard: { width: 1080, height: 1560 }, // portrait: header + 10 baris peringkat uang
    toplevel: { width: 1080, height: 1560 }, // portrait: header + 10 baris peringkat level
    ranklist: { width: 1200, height: 1500 }, // portrait: header + grid 3 x 7 pangkat
  },
};
