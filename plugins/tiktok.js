// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩
import { fileURLToPath } from 'url';
import { cmd } from '../command.js';
import config from '../config.js';
import axios from 'axios';

const __filename = fileURLToPath(import.meta.url);
const API = 'https://erfan-api.onrender.com/api/tiktok';
const KEY = process.env.TIKTOK_API_KEY || config?.TIKTOK_API_KEY || 'sahilxyt';
const FOOT = '⚡ *𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*';

async function fetchTikTok(q) {
    const { data } = await axios.get(API, { params: { q, key: KEY }, timeout: 60000 });
    if (!data?.ok) throw new Error(data?.message || data?.error || 'API failed');
    return data;
}

async function getFile(url) {
    const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 90000,
        maxContentLength: 60 * 1024 * 1024,
        headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    return Buffer.from(res.data);
}

function getInput(mek, q) {
    const quoted = mek.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    return q || quoted?.conversation || quoted?.extendedTextMessage?.text || '';
}

const findLink = (text) => text.match(/https?:\/\/(?:[\w-]+\.)?tiktok\.com\/\S+/i)?.[0];

function add(pattern, alias, desc, handler) {
    cmd({ pattern, alias, desc, category: 'download', react: '🎵', filename: __filename },
        async (conn, mek, m, ctx) => {
            try {
                await handler(conn, mek, ctx);
            } catch (err) {
                console.error('[TIKTOK]', err.message);
                ctx.reply('❌ *TikTok download fail.* Thodi der baad try karein.');
            }
        });
}

async function sendVideo(conn, mek, from, data) {
    if (!data.download) throw new Error('No video');
    await conn.sendMessage(from, {
        video: await getFile(data.download),
        mimetype: 'video/mp4',
        caption: `🎵 ${data.title || 'TikTok'}\n👤 ${data.author || 'Unknown'}\n\n${FOOT}`,
    }, { quoted: mek });
}

add('tiktok', ['tt', 'ttdl'], 'TikTok video download', async (conn, mek, { from, q, reply }) => {
    const link = findLink(getInput(mek, q));
    if (!link) return reply('📌 Use: .tiktok <link>');
    await sendVideo(conn, mek, from, await fetchTikTok(link));
});

add('tta', ['ttmp3', 'tiktokaudio'], 'TikTok audio download', async (conn, mek, { from, q, reply }) => {
    const link = findLink(getInput(mek, q));
    if (!link) return reply('📌 Use: .tta <link>');
    const data = await fetchTikTok(link);
    if (!data.audio) return reply('❌ Is video ka audio nahi mila.');
    await conn.sendMessage(from, { audio: await getFile(data.audio), mimetype: 'audio/mpeg' }, { quoted: mek });
});

add('tiktoksearch', ['tts2', 'ttsearch'], 'TikTok video search', async (conn, mek, { from, q, reply }) => {
    if (!q) return reply('📌 Use: .tiktoksearch funny cats');
    await sendVideo(conn, mek, from, await fetchTikTok(q));
});
