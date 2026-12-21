/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
 */
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { Agent } from 'undici'
import { resolvePublicHttpsTarget, createPinnedLookup } from '../../src/lib/system/safe-remote-audio.js'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const pluginConfig = {
      name: 'githubdl',
      alias: [],
      category: "download",
      description: 'Download repository GitHub sebagai ZIP',
      usage: '.githubdl <user> <repo> <branch>',
      example: '.githubdl niceplugin NiceBot main',
      isOwner: false,
      isPremium: false,
      isGroup: false,
      isPrivate: false,
      cooldown: 15,
      energi: 1,
      isEnabled: true
  }
;
const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 15000;
const DOWNLOAD_TIMEOUT_MS = 60000;
const MAX_REDIRECTS = 3;
const ALLOWED_ARCHIVE_HOSTS = new Set(['github.com', 'codeload.github.com']);

function validSegment(value) {
  return /^[A-Za-z0-9_.-]{1,100}$/.test(String(value || '')) &&
    value !== '.' && value !== '..';
}

function parseGitHubInput(args) {
  let username, repo, branch;
  if (String(args[0] || '').includes('github.com')) {
    let parsed;
    try { parsed = new URL(args[0]); } catch { throw new Error('URL GitHub tidak valid.'); }
    if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'github.com' || parsed.username || parsed.password) {
      throw new Error('Gunakan URL HTTPS github.com yang valid.');
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) throw new Error('URL harus berisi username dan repository.');
    username = parts[0];
    repo = parts[1].replace(/\.git$/i, '');
    branch = args[1] || 'main';
  } else {
    username = args[0];
    repo = args[1];
    branch = args[2] || 'main';
  }
  if (!validSegment(username) || !validSegment(repo) ||
      !String(branch || '').split('/').every((part) => validSegment(part))) {
    throw new Error('Username, repository, atau branch tidak valid.');
  }
  return { username, repo, branch: branch || 'main' };
}

async function fetchPinned(rawUrl, options = {}) {
  const { hostname, addresses } = await resolvePublicHttpsTarget(rawUrl);
  const dispatcher = new Agent({ connect: { lookup: createPinnedLookup(hostname, addresses) } });
  try {
    const response = await fetch(rawUrl, { ...options, dispatcher });
    return { response, dispatcher };
  } catch (error) {
    await dispatcher.close().catch(() => {});
    throw error;
  }
}

async function fetchArchive(url, signal) {
  let current = new URL(url);
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    if (current.protocol !== 'https:' || !ALLOWED_ARCHIVE_HOSTS.has(current.hostname.toLowerCase()) ||
        current.username || current.password) {
      throw new Error('Tujuan unduhan GitHub tidak diizinkan.');
    }
    const { response, dispatcher } = await fetchPinned(current.toString(), {
      method: 'GET', redirect: 'manual', signal, headers: { 'user-agent': 'CUYARA-Pro' },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      await response.body?.cancel().catch(() => {});
      await dispatcher.close().catch(() => {});
      if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect arsip GitHub melebihi batas.');
      current = new URL(location, current);
      continue;
    }
    if (!response.ok || !response.body) {
      await dispatcher.close().catch(() => {});
      throw new Error('Arsip repository tidak dapat diunduh (HTTP ' + response.status + ').');
    }
    const length = Number(response.headers.get('content-length') || 0);
    if (Number.isFinite(length) && length > MAX_ARCHIVE_BYTES) {
      await response.body.cancel().catch(() => {});
      await dispatcher.close().catch(() => {});
      throw new Error('Arsip repository melebihi batas 100 MB.');
    }
    return { response, dispatcher };
  }
  throw new Error('Redirect arsip GitHub tidak valid.');
}

async function handler(m, { sock }) {
  const args = m.args || [];
  if (!args[0]) {
    return m.reply(
      `⚠️ *CARA PAKAI*\\n\\n> \`${m.prefix}githubdl <user> <repo> <branch>\`\\n\\n> Contoh: \`${m.prefix}githubdl niceplugin NiceBot main\``
    );
  }

  let tmpFile = '';
  const controller = new AbortController();
  let timeout;
  try {
    const { username, repo, branch } = parseGitHubInput(args);
    await m.react('🕕');
    const apiController = new AbortController();
    const apiTimeout = setTimeout(() => apiController.abort(), REQUEST_TIMEOUT_MS);
    let repoInfo;
    let repoData;
    try {
      const apiTarget = `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo)}`;
      const pinnedApi = await fetchPinned(apiTarget, {
        signal: apiController.signal,
        headers: { accept: 'application/vnd.github+json', 'user-agent': 'CUYARA-Pro' },
      });
      repoInfo = pinnedApi.response;
      try {
        if (repoInfo.ok) {
          const body = await repoInfo.text();
          if (Buffer.byteLength(body) > 2 * 1024 * 1024) throw new Error('Metadata GitHub melebihi batas 2 MB.');
          repoData = JSON.parse(body);
        }
      } finally {
        await pinnedApi.dispatcher.close().catch(() => {});
      }
    } finally {
      clearTimeout(apiTimeout);
    }
    if (!repoInfo.ok) {
      await m.react('❌');
      return m.reply(`❌ Repository \`${username}/${repo}\` tidak ditemukan atau tidak publik.`);
    }
    const selectedBranch = branch || repoData.default_branch || 'main';
    const branchPath = selectedBranch.split('/').map(encodeURIComponent).join('/');
    const archiveUrl = `https://codeload.github.com/${encodeURIComponent(username)}/${encodeURIComponent(repo)}/zip/refs/heads/${branchPath}`;

    timeout = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
    const { response, dispatcher } = await fetchArchive(archiveUrl, controller.signal);
    const tmpDir = getRuntimeTempDir('tmp');
    await fs.promises.mkdir(tmpDir, { recursive: true });
    tmpFile = path.join(tmpDir, `githubdl_${randomUUID()}.zip`);
    let received = 0;
    const limiter = new Transform({
      transform(chunk, encoding, callback) {
        received += chunk.length;
        if (received > MAX_ARCHIVE_BYTES) return callback(new Error('Arsip repository melebihi batas 100 MB.'));
        callback(null, chunk);
      },
    });
    try {
      await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(tmpFile, { flags: 'wx' }), { signal: controller.signal });
    } finally {
      await dispatcher.close().catch(() => {});
    }
    if (!received) throw new Error('Arsip repository kosong.');

    const safeRepo = repo.replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 80);
    const safeBranch = selectedBranch.replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 80);
    await sock.sendMessage(m.chat, {
      document: { url: tmpFile },
      mimetype: 'application/zip',
      fileName: `${safeRepo}-${safeBranch}.zip`,
      caption: `📦 *GITHUB REPOSITORY*\\n\\n• Repository: *${username}/${repo}*\\n• Branch: *${selectedBranch}*\\n• Size: *${(received / 1024 / 1024).toFixed(2)} MB*`,
      contextInfo: { forwardingScore: 99, isForwarded: true },
    }, { quoted: m });
    await m.react('✅');
  } catch (error) {
    await m.react('❌').catch(() => {});
    const message = error?.name === 'AbortError' ? 'Waktu unduhan habis. Coba lagi nanti.' : (error?.message || 'Gagal mengunduh repository.');
    return m.reply('❌ ' + message);
  } finally {
    clearTimeout(timeout);
    controller.abort();
    if (tmpFile) await fs.promises.unlink(tmpFile).catch(() => {});
  }
}

export { pluginConfig as config, handler }
