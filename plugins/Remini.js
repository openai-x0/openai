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
async function hdViaHosts(buffer) {
    const file = new Blob([buffer], { type: 'image/jpeg' });
    const post = async (url, field) => {
        const form = new FormData();
        form.append(field, file, 'photo.jpg');
        return (await axios.post(url, form, { timeout: 60000 })).data;
    };
    const hosts = [
        ['uguu', async () => (await post('https://uguu.se/upload', 'files[]'))?.files?.[0]?.url],
        ['tmpfiles', async () => (await post('https://tmpfiles.org/api/v1/upload', 'file'))?.data?.url
            ?.replace(/tmpfiles\.org\//, 'tmpfiles.org/dl/').replace(/^http:/, 'https:')],
        ['catbox', async () => {
            const form = new FormData();
            form.append('reqtype', 'fileupload');
            form.append('time', '1h');
            form.append('fileToUpload', file, 'photo.jpg');
            return String((await axios.post('https://litterbox.catbox.moe/resources/internals/api.php', form, { timeout: 60000 })).data).trim();
        }],
    ];
    const errors = [];
    for (const [name, host] of hosts) {
        try {
            const link = await host();
            if (!link?.startsWith('https://')) throw new Error('no link');
            return await enhance(link);
        } catch (err) {
            errors.push(`${name}: ${err.response?.status || err.message}`);
            console.warn('[REMINI]', name, err.message);
        }
    }
    throw new Error(errors.join(', '));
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
        let note = '';
        try {
            step = 'HD API';
            result = await hdViaHosts(photo);
        } catch (err) {
            step = 'backup';
            note = `\n⚠️ Backup mode (${err.message})`;
            result = await localEnhance(photo);
        }
        // Size dikhane ke liye (pehle aur baad)
        let size = '';
        try {
            const { default: sharp } = await import('sharp');
            const [x, y] = await Promise.all([sharp(photo).metadata(), sharp(result).metadata()]);
            size = `\n📐 ${x.width}x${x.height} ➜ ${y.width}x${y.height}`;
        } catch {}

        // Document bhejne se WhatsApp photo compress nahi karta
        await conn.sendMessage(from, {
            document: result,
            mimetype: 'image/jpeg',
            fileName: 'SAHIL-MD-HD.jpg',
            caption: `*✅ Photo Enhanced to HD Quality!*${size}${note}\n${FOOT}`,
        }, { quoted: mek });
    } catch (err) {
        console.error('[REMINI]', err.message);
        reply(`❌ *Photo enhance nahi ho saki.*\nStep: ${step}\nError: ${err.message}\n\n${FOOT}`);
    }
});
