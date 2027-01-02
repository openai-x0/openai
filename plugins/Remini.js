import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);
const BASE = 'https://sczhou-codeformer.hf.space'; // free Hugging Face demo
const FOOT = '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*';

async function download(image) {
    let lib;
    try { lib = await import('@whiskeysockets/baileys'); } catch { lib = await import('baileys'); }
    const chunks = [];
    for await (const c of await lib.downloadContentFromMessage(image, 'image')) chunks.push(c);
    return Buffer.concat(chunks);
}

// CodeFormer: Gradio HTTP API, koi extra package ya key nahi
async function enhance(buffer) {
    const token = process.env.HF_TOKEN;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const { data: cfg } = await axios.get(`${BASE}/config`, { headers, timeout: 60000 });
    const root = BASE + (cfg.api_prefix || '');

    const { data: info } = await axios.get(`${root}/info`, { headers, timeout: 60000 });
    const name = Object.keys(info.named_endpoints || {})[0]?.replace(/^\//, '');
    if (!name) throw new Error('API endpoint nahi mila');

    const form = new FormData();
    form.append('files', new Blob([buffer], { type: 'image/jpeg' }), 'photo.jpg');
    const { data: files } = await axios.post(`${root}/upload`, form, { headers, timeout: 60000 });
    const file = { path: files[0], meta: { _type: 'gradio.FileData' } };

    // image, face_align, background_enhance, face_upsample, upscale, fidelity
    const { data: job } = await axios.post(`${root}/call/${name}`,
        { data: [file, true, true, true, 2, 0.6] }, { headers, timeout: 60000 });
    const { data: stream } = await axios.get(`${root}/call/${name}/${job.event_id}`,
        { headers, responseType: 'text', timeout: 180000 });

    const done = String(stream).match(/event: complete\s*\ndata: (.*)/);
    if (!done) {
        const err = String(stream).match(/event: error\s*\ndata: (.*)/)?.[1];
        throw new Error(err && err !== 'null' ? err : 'CodeFormer busy hai ya limit aa gayi');
    }
    const out = [JSON.parse(done[1])[0]].flat()[0];
    const url = out?.url || (out?.path && `${root}/file=${out.path}`);
    if (!url) throw new Error('Result nahi mila');
    const img = await axios.get(url, { headers, responseType: 'arraybuffer', timeout: 90000 });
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
        const why = err.message || String(err.title || err);
        console.error('[REMINI]', why);
        reply(`❌ *Photo enhance nahi ho saki.*\nError: ${why}\n\n${FOOT}`);
    }
});
b
