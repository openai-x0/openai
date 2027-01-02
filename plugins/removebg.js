
import axios from 'axios';
import FormData from 'form-data';
import { cmd } from '../command.js';

const WITHOUTBG_API_KEY = 'sk-85639e69edec137c4bc07700e0be33dc3b7ce822eebabf88becd78e5bd4583d3';

const API_URL =
  'https://api.withoutbg.com/v1.0/image-without-background';

cmd({
    pattern: 'removebg',
    alias: ['rmbg', 'nobg', 'bgremove'],
    desc: 'Remove image background',
    category: 'image',
    filename: __filename
}, async (m, conn) => {
    try {
        const quoted = m.quoted || m;
        const mime = quoted.mimetype || '';

        if (!mime.startsWith('image/')) {
            return m.reply(
                '❌ Reply to an image with .removebg'
            );
        }

        if (
            !WITHOUTBG_API_KEY ||
            WITHOUTBG_API_KEY === 'PASTE_YOUR_NEW_API_KEY_HERE'
        ) {
            return m.reply('❌ Please add your API key in removebg.js');
        }

        await m.reply('⏳ Removing background... Please wait.');

        // Download WhatsApp image
        const imageBuffer = await quoted.download();

        if (!imageBuffer || !imageBuffer.length) {
            return m.reply('❌ Image download failed.');
        }

        // Prepare API upload
        const form = new FormData();
        form.append('file', imageBuffer, {
            filename: 'sahil-image.jpg',
            contentType: mime
        });

        // Call withoutBG API
        const response = await axios.post(API_URL, form, {
            headers: {
                ...form.getHeaders(),
                'X-API-Key': WITHOUTBG_API_KEY
            },
            responseType: 'arraybuffer',
            timeout: 120000,
            maxBodyLength: Infinity,
            maxContentLength: Infinity
        });

        const pngBuffer = Buffer.from(response.data);

        if (!pngBuffer.length) {
            throw new Error('Empty image received from API');
        }

        // Send transparent PNG
        await conn.sendMessage(m.chat, {
            image: pngBuffer,
            mimetype: 'image/png',
            fileName: 'SAHIL-REMOVE-BG.png',
            caption:
                '✅ Background Removed Successfully!\n\n' +
                '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*'
        }, { quoted: m });

    } catch (error) {
        console.error('REMOVE BG ERROR:', error);

        let message = '❌ Background removal failed.';

        if (error.response?.status === 401) {
            message = '❌ Invalid API Key.';
        } else if (error.response?.status === 402) {
            message = '❌ API credits are insufficient.';
        } else if (error.response?.status === 403) {
            message = '❌ API credits have expired.';
        } else if (error.response?.status === 413) {
            message = '❌ Image is too large.';
        } else if (error.response?.status === 415) {
            message = '❌ Unsupported image format.';
        } else if (error.response?.status === 429) {
            message = '❌ API rate limit reached. Try again later.';
        }

        await m.reply(message);
    }
});
