/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
// Bagian config: payment
export default {
  payment: {
    qrisUrl: "https://cdn.zass.in/sKeUFBDLcu.jpg",
    methods: [
      { name: "Dana", number: "", holder: "" },
      { name: "GoPay", number: "", holder: "" },
      { name: "OVO", number: "", holder: "" },
      { name: "ShopeePay", number: "", holder: "" },
    ],
    banks: [],
    customText: "TF SCAN KE QRIS",
  },

  donasi: {
    payment: [
      { name: "Dana", number: "628172300004", holder: "SURYA ALFARIZKY @ITSME.CUYA" },
      { name: "GoPay", number: "08xxxxxxxxxx", holder: "Nama" },
      { name: "OVO", number: "08xxxxxxxxxx", holder: "Nama" },
    ],
    links: [
      { name: "Saweria", url: "saweria.co/halocuya" },
      { name: "Trakteer", url: "trakteer.id/itsme.cuya" },
    ],
    benefits: [
      "Mendukung development",
      "Server lebih stabil",
      "Fitur baru lebih cepat",
      "Priority support",
    ],
    qris: "https://cdn.zass.in/sKeUFBDLcu.jpg",
  }
};
