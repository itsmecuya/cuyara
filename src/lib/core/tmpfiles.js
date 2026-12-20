/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from "axios";
import FormData from "form-data";

/**
 * Upload buffer ke 0x0.st dan kembalikan tautan langsungnya.
 * @returns {Promise<{ url: string, directUrl: string, directLink: string }>}
 */
export async function uploadTo0x0(buffer, { filename = "file.bin", contentType = "application/octet-stream" } = {}) {
  const form = new FormData();
  form.append("file", buffer, { filename, contentType });
  const res = await axios.post("https://0x0.st", form, {
    headers: { ...form.getHeaders(), "User-Agent": "ElysiaAssistant/1.0 (WhatsApp bot)" },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
    timeout: 60000,
  });
  const url = String(res.data || "").trim();
  if (!/^https?:\/\//i.test(url)) throw new Error("Upload 0x0.st gagal");
  return { url, directUrl: url, directLink: url };
}

export default { uploadTo0x0 };
