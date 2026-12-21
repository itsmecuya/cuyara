/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { spawn } from 'node:child_process'

const pluginConfig = {
    name: "speedtest",
    alias: [],
    category: "tools",
    description: "speedtest",
    usage: ".speedtest",
    example: ".speedtest",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

const SPEEDTEST_TIMEOUT_MS = 30_000;
const SPEEDTEST_OUTPUT_LIMIT = 16 * 1024;

function runSpeedtest() {
    return new Promise((resolve, reject) => {
        const child = spawn('speedtest-cli', ['--simple'], {
            shell: false,
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true,
        });
        let stdout = '';
        let stderr = '';
        let settled = false;
        let totalOutputBytes = 0;
        const finish = (error, result) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            error ? reject(error) : resolve(result);
        };
        const consumeOutput = (target, chunk) => {
            totalOutputBytes += chunk.length;
            if (totalOutputBytes > SPEEDTEST_OUTPUT_LIMIT) {
                child.kill('SIGKILL');
                finish(new Error('Output speedtest melebihi batas 16 KB'));
                return;
            }
            if (target === 'stdout') stdout += chunk.toString();
            else stderr += chunk.toString();
        };
        child.stdout.on('data', chunk => consumeOutput('stdout', chunk));
        child.stderr.on('data', chunk => consumeOutput('stderr', chunk));
        child.once('error', error => finish(new Error(`speedtest-cli tidak tersedia: ${error.message}`)));
        child.once('close', code => code === 0
            ? finish(null, { stdout: stdout.trim(), stderr: stderr.trim() })
            : finish(new Error((stderr || `speedtest-cli exit ${code}`).slice(0, 1000))));
        const timer = setTimeout(() => {
            child.kill('SIGKILL');
            finish(new Error('Speedtest melewati batas waktu 30 detik'));
        }, SPEEDTEST_TIMEOUT_MS);
        timer.unref?.();
    });
}

  async function handler(m, { sock, reply }) {
      await reply('⚡ Running speedtest, ᴍᴏʜᴏɴ ᴛᴜɴɢɢᴜ...');
      try {
          const { stdout, stderr } = await runSpeedtest();
          if (stdout) {
              await sock.sendMessage(m.chat, { text: `🚀 *🚀 *ʜᴀsɪʟ sᴘᴇᴇᴅᴛᴇsᴛ:**\n\n${stdout.trim()}` }, { quoted: m });
          } else if (stderr) {
              await sock.sendMessage(m.chat, { text: `⚠️ *Speedtest Error:*\n${stderr}` }, { quoted: m });
          }
      } catch (err) {
          await sock.sendMessage(m.chat, { text: `❌ *Error executing speedtest:*\n${err.message}` }, { quoted: m });
      }
  };

export { pluginConfig as config, handler }
