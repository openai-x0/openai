// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import ffmpeg from 'ffmpeg-static';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);
const run = promisify(execFile);
const DIR = path.join(process.cwd(), 'bgm'); // songs: bgm/1.mp3, bgm/2.mp3 ...
const VOLUME = 0.12;
const sessions = new WeakMap(); // conn -> { picks, sent }

async function songs() {
    try {
        return (await fs.readdir(DIR)).filter((f) => f.endsWith('.mp3'))
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    } catch { return []; }
}

async function download(audio) {
    let lib;
    try { lib = await import('@whiskeysockets/baileys'); } catch { lib = await import('baileys'); }
    const chunks = [];
    for await (const c of await lib.downloadContentFromMessage(audio, 'audio')) chunks.push(c);
    return Buffer.concat(chunks);
}

function listen(conn, s) {
    conn.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify' && type !== 'append') return;
        for (const msg of messages) {
            const chat = msg.key?.remoteJid;
            const audio = msg.message?.audioMessage || msg.message?.ephemeralMessage?.message?.audioMessage;
            if (!chat || !audio?.ptt || s.sent.has(msg.key.id)) continue;
            if (Date.now() / 1000 - Number(msg.messageTimestamp) > 120) continue;
            const who = msg.key.fromMe ? 'me' : msg.key.participant || chat;
            const song = s.picks.get(`${chat}|${who}`);
            if (!song || Number(audio.seconds) > 180) continue;

            let tmp;
            try {
                tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'bgm-'));
                const voice = path.join(tmp, 'voice.ogg');
                const out = path.join(tmp, 'out.ogg');
                await fs.writeFile(voice, await download(audio));
                await run(ffmpeg, ['-i', voice, '-stream_loop', '-1', '-i', path.join(DIR, song),
                    '-filter_complex', `[1:a]volume=${VOLUME}[b];[0:a][b]amix=inputs=2:duration=first:normalize=0`,
                    '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '64k', out], { timeout: 90000 });
                const sent = await conn.sendMessage(chat,
                    { audio: await fs.readFile(out), mimetype: 'audio/ogg; codecs=opus', ptt: true },
                    { quoted: msg });
                s.sent.add(sent?.key?.id);
            } catch (err) {
                console.error('[BGM]', err.message);
            } finally {
                if (tmp) await fs.rm(tmp, { recursive: true, force: true });
            }
        }
    });
}

cmd({
    pattern: 'bgm',
    desc: 'Voice note ke peeche background music',
    category: 'fun',
    react: '🎵',
    filename: __filename,
}, async (conn, mek, m, { from, args, reply }) => {
    const send = reply;
    reply = (t) => send(`${t}\n\n> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*`);
    const list = await songs();
    if (!list.length) return reply('❌ bgm folder mein koi mp3 nahi.');

    let s = sessions.get(conn);
    if (!s) {
        s = { picks: new Map(), sent: new Set() };
        sessions.set(conn, s);
        listen(conn, s);
    }
    const who = mek.key.fromMe ? 'me' : mek.key.participant || from;
    const key = `${from}|${who}`;
    const arg = (args[0] || '').toLowerCase();

    if (arg === 'off') { s.picks.delete(key); return reply('✅ BGM band.'); }

    const song = list[Number(arg) - 1];
    if (!song) {
        const menu = list.map((f, i) => `${i + 1}. ${f.replace(/\.mp3$/, '')}`).join('\n');
        return reply(`🎵 *BGM LIST*\n\n${menu}\n\nSelect: .bgm 1\nBand: .bgm off`);
    }
    s.picks.set(key, song);
    return reply(`✅ Song ${arg} select ho gaya. Ab voice note bhejein.`);
});
