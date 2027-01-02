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

// API ko link chahiye, is liye photo temporary site par upload hoti hai
async function upload(buffer) {
    const file = new Blob([buffer], { type: 'image/jpeg' });
    const post = async (url, field) => {
        const form = new FormData();
        form.append(field, file, 'photo.jpg');
        return (await axios.post(url, form, { timeout: 60000 })).data;
    };
    const hosts = [
        async () => (await post('https://uguu.se/upload', 'files[]'))?.files?.[0]?.url,
        async () => (await post('https://tmpfiles.org/api/v1/upload', 'file'))?.data?.url
            ?.replace(/tmpfiles\.org\//, 'tmpfiles.org/dl/').replace(/^http:/, 'https:'),
    ];
    let last = 'Upload failed';
    for (const host of hosts) {
        try {
            const link = await host();
            if (link) return link;
        } catch (err) {
            last = err.message;
            console.warn('[REMINI] upload:', err.message);
        }
    }
    throw new Error(last);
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

// Backup: API band ho to photo bot par hi saaf hoti hai (AI nahi)
async function localEnhance(buffer) {
    const { default: sharp } = await import('sharp');
    const { width } = await sharp(buffer).metadata();
    return sharp(buffer)
        .rotate()
        .resize({ width: Math.min(width * 2, 3000), kernel: 'lanczos3' })
        .median(3)
        .sharpen({ sigma: 1.2 })
        .modulate({ saturation: 1.08 })
        .jpeg({ quality: 95 })
        .toBuffer();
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
        let result;
        try {
            step = 'upload';
            const link = await upload(photo);
            step = 'HD API';
            result = await enhance(link);
        } catch (err) {
            console.warn('[REMINI]', step, err.message);
            step = 'backup';
            result = await localEnhance(photo);
        }
        await conn.sendMessage(from, {
            image: result,
            caption: `*✅ Photo Enhanced to HD Quality!*\n${FOOT}`,
        }, { quoted: mek });
    } catch (err) {
        console.error('[REMINI]', err.message);
        reply(`❌ *Photo enhance nahi ho saki.*\nStep: ${step}\nError: ${err.message}\n\n${FOOT}`);
    }
});
