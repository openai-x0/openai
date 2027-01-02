import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';
import config from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const API = 'https://erfan-api.onrender.com/api/hdimage';
const KEY = process.env.REMINI_API_KEY || config?.REMINI_API_KEY || 'sahilxyt';
const FOOT = '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*';

async function download(image) {
    let lib;
    try { lib = await import('@whiskeysockets/baileys'); } catch { lib = await import('baileys'); }
    const chunks = [];
    for await (const c of await lib.downloadContentFromMessage(image, 'image')) chunks.push(c);
    return Buffer.concat(chunks);
}

// API ko link chahiye, is liye photo 1 ghante ke liye upload hoti hai
async function upload(buffer) {
    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('time', '1h');
    form.append('fileToUpload', new Blob([buffer], { type: 'image/jpeg' }), 'photo.jpg');
    const { data } = await axios.post('https://litterbox.catbox.moe/resources/internals/api.php', form, { timeout: 60000 });
    if (!String(data).startsWith('https://')) throw new Error('Upload failed');
    return String(data).trim();
}

async function enhance(link) {
    const res = await axios.get(API, { params: { url: link, key: KEY }, responseType: 'arraybuffer', timeout: 120000 });
    if (String(res.headers['content-type']).startsWith('image/')) return Buffer.from(res.data);

    const data = JSON.parse(Buffer.from(res.data).toString());
    const result = data.download || data.result?.url || data.result;
    if (!data.ok || typeof result !== 'string') throw new Error(data.error || data.message || 'API failed');
    const img = await axios.get(result, { responseType: 'arraybuffer', timeout: 90000 });
    return Buffer.from(img.data);
}

cmd({
    pattern: 'remini',
    alias: ['hd', 'enhance'],
    desc: 'Photo ko HD banayein',
    category: 'tools',
    react: '✨',
    filename: __filename,
}, async (conn, mek, m, { from, reply }) => {
    const msg = mek.message?.ephemeralMessage?.message || mek.message;
    const quoted = msg?.extendedTextMessage?.contextInfo?.quotedMessage;
    const image = quoted?.imageMessage
        || quoted?.viewOnceMessageV2?.message?.imageMessage
        || quoted?.ephemeralMessage?.message?.imageMessage
        || msg?.imageMessage;

    // View once photo ko dobara save/forward nahi karte
    if (!image || image.viewOnce) {
        return reply(`📸 *Please reply to an image!*\n\n> *Usage:* Reply to an image with .remini\n\n${FOOT}`);
    }

    let step = 'download';
    try {
        const photo = await download(image);
        step = 'upload';
        const link = await upload(photo);
        step = 'HD API';
        await conn.sendMessage(from, {
            image: await enhance(link),
            caption: `*✅ Photo Enhanced to HD Quality!*\n${FOOT}`,
        }, { quoted: mek });
    } catch (err) {
        console.error('[REMINI]', err.message);
        reply(`❌ *Photo enhance nahi ho saki.*\nStep: ${step}\nError: ${err.message}\n\n${FOOT}`);
    }
});
