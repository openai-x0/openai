
import { fileURLToPath } from 'url';
import axios from 'axios';
import FormData from 'form-data';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

const API = 'https://erfan-api.onrender.com/api/removebg';
const API_KEY = 'sahilxyt';

const FOOT = '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*';

async function download(image) {
    let lib;
    try {
        lib = await import('@whiskeysockets/baileys');
    } catch {
        lib = await import('baileys');
    }

    const chunks = [];
    for await (const c of await lib.downloadContentFromMessage(image, 'image')) {
        chunks.push(c);
    }
    return Buffer.concat(chunks);
}

async function uploadCatbox(buffer) {
    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('fileToUpload', buffer, {
        filename: 'sahil-image.jpg',
        contentType: 'image/jpeg'
    });

    const { data } = await axios.post(
        'https://catbox.moe/user/api.php',
        form,
        {
            headers: form.getHeaders(),
            timeout: 60000,
            maxBodyLength: Infinity
        }
    );

    const url = String(data).trim();

    if (!url.startsWith('https://files.catbox.moe/')) {
        throw new Error('Catbox upload failed');
    }

    return url;
}

async function removeBackground(buffer) {
    const imageUrl = await uploadCatbox(buffer);

    const { data } = await axios.get(API, {
        params: {
            url: imageUrl,
            key: API_KEY
        },
        timeout: 120000
    });

    if (!data?.ok || !data?.download) {
        throw new Error(data?.error || 'Background removal failed');
    }

    const result = await axios.get(data.download, {
        responseType: 'arraybuffer',
        timeout: 120000
    });

    return Buffer.from(result.data);
}

cmd({
    pattern: 'removebg',
    alias: ['rmbg', 'nobg'],
    desc: 'Remove image background',
    category: 'tools',
    react: '🪄',
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {

    const msg = mek.message?.ephemeralMessage?.message || mek.message;
    const quoted = msg?.extendedTextMessage?.contextInfo?.quotedMessage;

    const image = quoted?.imageMessage
        || quoted?.ephemeralMessage?.message?.imageMessage
        || msg?.imageMessage;

    if (!image || image.viewOnce) {
        return reply(
            `📸 *Please reply to an image!*\n\n` +
            `*Usage:* Reply to an image with .removebg\n\n${FOOT}`
        );
    }

    try {
        await reply('⏳ *SAHIL-MD: Removing Background...*');

        const original = await download(image);
        const result = await removeBackground(original);

        await conn.sendMessage(from, {
            image: result,
            mimetype: 'image/png',
            caption: `*✅ Background Removed Successfully!*\n${FOOT}`
        }, { quoted: mek });

    } catch (err) {
        const why = err.response?.data?.error
            || err.message
            || 'Unknown error';

        console.error('[REMOVEBG]', why);

        await reply(
            `❌ *Background remove nahi ho saka.*\n` +
            `Error: ${why}\n\n${FOOT}`
        );
    }
});
