import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);
const API = 'https://techhk.aoscdn.com/api/tasks/visual/scale';
const PICWISH_KEY = 'wxm47bdsyn65l05cm';
const FOOT = '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*';

async function download(image) {
    let lib;
    try { lib = await import('@whiskeysockets/baileys'); } catch { lib = await import('baileys'); }
    const chunks = [];
    for await (const c of await lib.downloadContentFromMessage(image, 'image')) chunks.push(c);
    return Buffer.concat(chunks);
}

// PicWish: task banao, phir result aane tak check karo
async function enhance(buffer) {
    const headers = { 'X-API-KEY': PICWISH_KEY };
    const form = new FormData();
    form.append('sync', '0');
    form.append('image_file', new Blob([buffer], { type: 'image/jpeg' }), 'photo.jpg');

    const { data: created } = await axios.post(API, form, { headers, timeout: 60000 });
    const id = created?.data?.task_id;
    if (!id) throw new Error(created?.message || 'Task nahi bana');

    for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const { data } = await axios.get(`${API}/${id}`, { headers, timeout: 20000 });
        const task = data?.data;
        if (task?.state === 1 && task.image) {
            const img = await axios.get(task.image, { responseType: 'arraybuffer', timeout: 90000 });
            return Buffer.from(img.data);
        }
        if (task?.state < 0) throw new Error(task.state_detail || `Task fail (${task.state})`);
    }
    throw new Error('Timeout');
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
        || quoted?.ephemeralMessage?.message?.imageMessage
        || msg?.imageMessage;

    if (!image || image.viewOnce) {
        return reply(`📸 *Please reply to an image!*\n\n> *Usage:* Reply to an image with .remini\n\n${FOOT}`);
    }

    try {
        const result = await enhance(await download(image));
        // WhatsApp HD jaisa: high quality JPEG, lambi side max 4096px
        const { default: sharp } = await import('sharp');
        const hd = await sharp(result)
            .resize({ width: 4096, height: 4096, fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 95 })
            .toBuffer();

        await conn.sendMessage(from, {
            image: hd,
            caption: `*✅ Photo Enhanced to HD Quality!*\n${FOOT}`,
        }, { quoted: mek });
    } catch (err) {
        const why = err.response?.data?.message || err.message;
        console.error('[REMINI]', why);
        reply(`❌ *Photo enhance nahi ho saki.*\nError: ${why}\n\n${FOOT}`);
    }
});
