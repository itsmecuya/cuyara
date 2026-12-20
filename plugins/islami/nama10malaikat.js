/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "nama10malaikat",
  alias: [],
  category: "islami",
  description: 'Daftar 10 Malaikat Allah beserta tugasnya',
  usage: '.nama10malaikat',
  example: '.nama10malaikat',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🌟 *10 MALAIKAT ALLAH*\\n1. Jibril (Wahyu) | 2. Mikail (Rezeki)\\n3. Israfil (Sangkakala) | 4. Izrail (Mencabut nyawa)\\n5. Munkar & 6. Nakir (Tanya kubur)\\n7. Raqib (Amal baik) | 8. Atid (Amal buruk)\\n9. Malik (Penjaga neraka) | 10. Ridwan (Penjaga surga)');
}

export { pluginConfig as config, handler };
