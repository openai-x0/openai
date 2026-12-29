import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';
import config from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const API = 'https://erfan-api.onrender.com/api/cricketlive';
const KEY = process.env.CRICKET_API_KEY || config?.CRICKET_API_KEY || 'sahilxyt';

cmd({
    pattern: 'cricket',
    alias: ['score', 'livecricket'],
    desc: 'Live cricket score',
    category: 'search',
    react: '🏏',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const res = await axios.get(API, { params: { q: 'random', key: KEY }, timeout: 60000 });
        const all = res.data?.matches || [];
        const search = (q || '').trim().toLowerCase();
        const found = search
            ? all.filter((x) => [x.team1, x.team2, x.team1Short, x.team2Short, x.series]
                .join(' ').toLowerCase().includes(search))
            : all;

        if (!found.length) return reply('❌ Koi match nahi mila.');

        const blocks = found.slice(0, 8).map((x) => {
            const scores = (x.innings || []).map((i) =>
                `• ${i.team}: *${i.runs}/${i.wickets ?? 0}* (${i.overs} ov)`).join('\n');
            return `🏏 *${x.team1} vs ${x.team2}*\n${x.match} • ${x.format}\n${scores}\n📢 ${x.status}`;
        });

        const more = found.length > 8 ? `\n\n➕ ${found.length - 8} aur match. Team likhein: .cricket india` : '';
        await conn.sendMessage(from, {
            text: `*🔴 LIVE CRICKET*\n\n${blocks.join('\n\n')}${more}\n\n> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*`,
        }, { quoted: mek });
    } catch (err) {
        console.error('[CRICKET]', err.message);
        reply('❌ Score abhi nahi mil raha, thodi der baad try karein.');
    }
});
