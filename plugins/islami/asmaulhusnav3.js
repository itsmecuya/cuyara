/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "asmaulhusnav3",
  alias: [],
  category: "islami",
  description: 'Menampilkan Asmaul Husna pilihan beserta artinya',
  usage: '.asmaulhusna',
  example: '.asmaulhusna',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply("🕌 *ASMAUL HUSNA*\\n1. Ar-Rahman (Maha Pengasih)\\n2. Ar-Rahim (Maha Penyayang)\\n3. Al-Malik (Maha Merajai)\\n4. Al-Quddus (Maha Suci)\\n5. As-Salam (Maha Memberi Kesejahteraan)\\n6. Al-Mu'min (Maha Memberi Keamanan)\\n7. Al-Muhaimin (Maha Pemelihara)\\n8. Al-Aziz (Maha Perkasa)\\n9. Al-Jabbar (Maha Kuasa)\\n10. Al-Mutakabbir (Maha Megah)");
}

export { pluginConfig as config, handler };
