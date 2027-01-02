// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩
// Background Music Voice Note Command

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

// ======================================
// ADD YOUR SONG URLS HERE
// ======================================

const SONGS = [
    {
        name: 'Background Music 1',
        url: 'https://sourcemirrors.org/hosted/95938-1.mp3'
    }
];

// Music volume: 0.12 = 12%
const VOLUME = 0.12;

// Voice note maximum duration
const MAX_DURATION = 180;

const sessions = new WeakMap();

function getSession(conn) {
    let s = sessions.get(conn);

    if (!s) {
        s = {
            picks: new Map(),
            sent: new Set(),
            processing: new Set()
        };

        sessions.set(conn, s);
        listen(conn, s);
    }

    return s;
}

function getAudioMessage(message) {
    let msg = message;

    while (msg) {
        if (msg.audioMessage) return msg.audioMessage;

        msg =
            msg.ephemeralMessage?.message ||
            msg.viewOnceMessage?.message ||
            msg.viewOnceMessageV2?.message ||
            msg.documentWithCaptionMessage?.message;
    }

    return null;
}

async function downloadVoice(audio) {
    let baileys;

    try {
        baileys = await import('@whiskeysockets/baileys');
    } catch {
        baileys = await import('baileys');
    }

    const chunks = [];

    const stream = await baileys.downloadContentFromMessage(
        audio,
        'audio'
    );

    for await (const chunk of stream) {
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

async function downloadSong(url, output) {
    const response = await fetch(url, {
        redirect: 'follow',
        headers: {
            'User-Agent': 'Mozilla/5.0'
        },
        signal: AbortSignal.timeout(60000)
    });

    if (!response.ok) {
        throw new Error(`Song download failed: HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';

    if (
        contentType.includes('text/html') ||
        contentType.includes('application/json')
    ) {
        throw new Error('URL MP3 file nahi de raha, HTML/JSON mila hai.');
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    if (!buffer.length) {
        throw new Error('Downloaded song file empty hai.');
    }

    await fs.writeFile(output, buffer);
}

async function mixAudio(voice, music, output) {
    if (!ffmpeg) {
        throw new Error('ffmpeg-static install ya configure nahi hai.');
    }

    await run(ffmpeg, [
        '-y',
        '-i', voice,
        '-stream_loop', '-1',
        '-i', music,
        '-filter_complex',
        `[1:a]volume=${VOLUME}[bg];[0:a][bg]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[out]`,
        '-map', '[out]',
        '-ac', '1',
        '-ar', '48000',
        '-c:a', 'libopus',
        '-b:a', '64k',
        '-f', 'ogg',
        output
    ], {
        timeout: 120000,
        maxBuffer: 10 * 1024 * 1024
    });
}

function listen(conn, s) {
    conn.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify' && type !== 'append') return;

        for (const msg of messages) {
            const chat = msg.key?.remoteJid;
            const id = msg.key?.id;

            if (!chat || !id || s.sent.has(id)) continue;
            if (s.processing.has(id)) continue;

            const audio = getAudioMessage(msg.message);

            if (!audio?.ptt) continue;

            const timestamp = Number(msg.messageTimestamp);

            if (
                timestamp &&
                Date.now() / 1000 - timestamp > 120
            ) continue;

            if (Number(audio.seconds || 0) > MAX_DURATION) continue;

            const who = msg.key.fromMe
                ? 'me'
                : msg.key.participant || chat;

            const key = `${chat}|${who}`;
            const songIndex = s.picks.get(key);

            if (songIndex === undefined) continue;

            const selectedSong = SONGS[songIndex];

            if (!selectedSong) continue;

            s.processing.add(id);

            let tmp;

            try {
                tmp = await fs.mkdtemp(
                    path.join(os.tmpdir(), 'sahil-bgm-')
                );

                const voiceFile = path.join(tmp, 'voice.ogg');
                const musicFile = path.join(tmp, 'music.mp3');
                const outputFile = path.join(tmp, 'mixed.ogg');

                const voiceBuffer = await downloadVoice(audio);

                await fs.writeFile(voiceFile, voiceBuffer);

                await downloadSong(selectedSong.url, musicFile);

                await mixAudio(
                    voiceFile,
                    musicFile,
                    outputFile
                );

                const outputBuffer = await fs.readFile(outputFile);

                const sent = await conn.sendMessage(
                    chat,
                    {
                        audio: outputBuffer,
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true
                    },
                    {
                        quoted: msg
                    }
                );

                if (sent?.key?.id) {
                    s.sent.add(sent.key.id);
                }

            } catch (error) {
                console.error('[SAHIL BGM ERROR]', error);

                try {
                    await conn.sendMessage(
                        chat,
                        {
                            text: '❌ BGM process nahi ho saka. Song URL ya FFmpeg check karein.'
                        },
                        { quoted: msg }
                    );
                } catch {}
            } finally {
                s.processing.delete(id);

                if (tmp) {
                    await fs.rm(tmp, {
                        recursive: true,
                        force: true
                    });
                }
            }
        }
    });
}

// ======================================
// BGM COMMAND
// ======================================

cmd({
    pattern: 'bgm',
    desc: 'Voice note ke peeche background music lagayein',
    category: 'fun',
    react: '🎵',
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {

    const send = reply;

    reply = (text) => send(
        `${text}\n\n> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*`
    );

    const s = getSession(conn);

    const who = mek.key.fromMe
        ? 'me'
        : mek.key.participant || from;

    const key = `${from}|${who}`;

    const arg = (args[0] || '').toLowerCase();

    // OFF
    if (arg === 'off') {
        s.picks.delete(key);
        return reply('✅ Background music band kar di gayi hai.');
    }

    // SONG LIST
    if (!arg) {
        const menu = SONGS.map((song, index) => {
            return `${index + 1}. ${song.name}`;
        }).join('\n');

        return reply(
            `🎵 *SAHIL-MD BGM LIST*\n\n${menu}\n\n` +
            `Select: .bgm 1\n` +
            `Band: .bgm off`
        );
    }

    // SELECT SONG
    const index = Number(arg) - 1;

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= SONGS.length
    ) {
        return reply('❌ Invalid song number. .bgm likh kar list dekhein.');
    }

    s.picks.set(key, index);

    return reply(
        `✅ *BGM SELECTED*\n\n` +
        `🎵 Song: ${SONGS[index].name}\n\n` +
        `Ab apna voice note bhejein. Background music automatically mix ho jayegi.`
    );
});
// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩

import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import axios from 'axios';
import ffmpeg from 'ffmpeg-static';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);
const run = promisify(execFile);

const VOLUME = 0.12;

const FOOT =
    '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*';

// SONG COLLECTION
const SONGS = [
    {
        name: 'Song 1',
        url: 'https://sourcemirrors.org/hosted/95938-1.mp3'
    }
];

const sessions = new WeakMap();

async function download(audio) {
    let lib;

    try {
        lib = await import('@whiskeysockets/baileys');
    } catch {
        lib = await import('baileys');
    }

    const chunks = [];

    for await (const chunk of await lib.downloadContentFromMessage(
        audio,
        'audio'
    )) {
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

async function downloadSong(url, output) {
    const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: 50 * 1024 * 1024,
        headers: {
            'User-Agent': 'Mozilla/5.0'
        }
    });

    const buffer = Buffer.from(response.data);

    if (!buffer.length) {
        throw new Error('Song download returned empty data');
    }

    await fs.writeFile(output, buffer);
}

function listen(conn, s) {
    conn.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify' && type !== 'append') return;

        for (const msg of messages) {
            const chat = msg.key?.remoteJid;

            const audio =
                msg.message?.audioMessage ||
                msg.message?.ephemeralMessage?.message?.audioMessage;

            if (!chat || !audio?.ptt) continue;
            if (s.sent.has(msg.key.id)) continue;

            if (
                Date.now() / 1000 -
                Number(msg.messageTimestamp) > 120
            ) continue;

            const who = msg.key.fromMe
                ? 'me'
                : msg.key.participant || chat;

            const song = s.picks.get(`${chat}|${who}`);

            if (!song || Number(audio.seconds) > 180) continue;

            let tmp;

            try {
                tmp = await fs.mkdtemp(
                    path.join(os.tmpdir(), 'sahil-bgm-')
                );

                const voice = path.join(tmp, 'voice.ogg');
                const music = path.join(tmp, 'music.mp3');
                const output = path.join(tmp, 'output.ogg');

                await fs.writeFile(voice, await download(audio));

                await downloadSong(song.url, music);

                await run(ffmpeg, [
                    '-i', voice,
                    '-stream_loop', '-1',
                    '-i', music,
                    '-filter_complex',
                    `[1:a]volume=${VOLUME}[bg];[0:a][bg]amix=inputs=2:duration=first:normalize=0`,
                    '-ac', '1',
                    '-ar', '48000',
                    '-c:a', 'libopus',
                    '-b:a', '64k',
                    '-y',
                    output
                ], {
                    timeout: 90000
                });

                const sent = await conn.sendMessage(
                    chat,
                    {
                        audio: await fs.readFile(output),
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true
                    },
                    { quoted: msg }
                );

                if (sent?.key?.id) {
                    s.sent.add(sent.key.id);
                }

            } catch (err) {
                console.error('[SAHIL BGM ERROR]', err);

            } finally {
                if (tmp) {
                    await fs.rm(tmp, {
                        recursive: true,
                        force: true
                    });
                }
            }
        }
    });
}

cmd({
    pattern: 'bgm',
    desc: 'Voice note background music',
    category: 'fun',
    react: '🎵',
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {

    const send = reply;

    reply = (text) => send(`${text}\n\n${FOOT}`);

    let s = sessions.get(conn);

    if (!s) {
        s = {
            picks: new Map(),
            sent: new Set()
        };

        sessions.set(conn, s);
        listen(conn, s);
    }

    const who = mek.key.fromMe
        ? 'me'
        : mek.key.participant || from;

    const key = `${from}|${who}`;
    const arg = (args[0] || '').toLowerCase();

    if (arg === 'off') {
        s.picks.delete(key);
        return reply('✅ Background music band ho gaya.');
    }

    if (!arg) {
        return reply(
            `🎵 *SAHIL-MD BGM LIST*\n\n` +
            `1. Song 1\n\n` +
            `Select: .bgm 1\n` +
            `Band: .bgm off`
        );
    }

    const index = Number(arg) - 1;
    const song = SONGS[index];

    if (!song) {
        return reply('❌ Invalid song number.');
    }

    s.picks.set(key, song);

    return reply(
        `✅ Song selected successfully!\n\n` +
        `🎵 ${song.name}\n\n` +
        `Ab voice note bhejein.`
    );
});
