import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';
import config from '../config.js';

const __filename = fileURLToPath(import.meta.url);
// Yahan apni PUBLIC repo wali notice.json ka raw link dalein
const NOTICE_URL = process.env.NOTICE_URL || config?.NOTICE_URL || 'https://raw.githubusercontent.com/openai-x0/notice/main/notice.json';
const started = new WeakSet();
const seen = new WeakMap();
const off = new WeakSet();

async function check(conn) {
    if (off.has(conn)) return;
    try {
        const { data } = await axios.get(NOTICE_URL, { params: { t: Date.now() }, timeout: 20000 });
        if (!data?.id || !data?.text) return;
        if (data.until && Date.now() > Date.parse(data.until)) return;
        if (seen.get(conn) === data.id) return;
        const me = conn.user.id.split(':')[0].split('@')[0] + '@s.whatsapp.net';
        await conn.sendMessage(me, { text: `📢 *SAHIL-MD NOTICE*\n\n${data.text}\n\n_Band karne ke liye: .notice off_` });
        seen.set(conn, data.id);
    } catch (err) {
        console.warn('[NOTICE]', err.message);
    }
}

cmd({ on: 'body' }, async (conn) => {
    if (started.has(conn)) return;
    started.add(conn);
    check(conn);
    setInterval(() => check(conn), 10 * 60 * 1000);
});

cmd({
    pattern: 'notice',
    desc: 'Owner notices on/off',
    category: 'settings',
    filename: __filename,
}, async (conn, mek, m, { args, reply, isOwner, isCreator }) => {
    if (!isOwner && !isCreator) return reply('*📛 Owner only command.*');
    if (args[0] === 'off') { off.add(conn); return reply('✅ Notices band.'); }
    off.delete(conn);
    return reply('✅ Notices on.');
});
