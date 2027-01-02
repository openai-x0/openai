// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩

import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);
const run = promisify(execFile);

// ==================================
// SONG URLS
// ==================================

const SONGS = [
    {
        name: 'Background Music 1',
        url: 'https://sourcemirrors.org/hosted/95938-1.mp3'
    }
];

const VOLUME = 0.12;
const sessions = new WeakMap();

// ==================================
// FFmpeg EXECUTION
// ==================================

async function runFFmpeg(args) {
    const paths = [
        'ffmpeg',
        '/usr/bin/ffmpeg',
        '/usr/local/bin/ffmpeg'
    ];

    let lastError;

    for (const executable of paths) {
        try {
            return await run(executable, args, {
                timeout: 120000,
                maxBuffer: 10 * 1024 * 1024
            });
        } catch (error) {
            lastError = error;

            if (error.code !== 'ENOENT') {
                throw error;
            }
        }
    }

    throw new Error(
        'FFmpeg server par available nahi hai. ' +
        'Executable nahi mila: ' + (lastError?.message || 'Unknown error')
    );
}

// ==================================
// SESSION
// ==================================

function getSession(conn) {
    let s = sessions.get(conn);

    if (!s) {
        s = {
            picks: new Map(),
            processing: new Set()
        };

        sessions.set(conn, s);
        startListener(conn, s);
    }

    return s;
}

// ==================================
// DOWNLOAD VOICE
// ==================================

async function downloadVoice(audio) {
    let baileys;

    try {
        baileys = await import('@whiskeysockets/baileys');
    } catch {
        baileys = await import('baileys');
    }

    const stream = await baileys.downloadContentFromMessage(
        audio,
        'audio'
    );

    const chunks = [];

    for await (const chunk of stream) {
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

// ==================================
// DOWNLOAD SONG
// ==================================

async function downloadSong(url, output) {
    const response = await fetch(url, {
        redirect: 'follow',
        headers: {
            'User-Agent': 'Mozilla/5.0'
        },
        signal: AbortSignal.timeout(60000)
    });

    if (!response.ok) {
        throw new Error(`Song URL Error: HTTP ${response.status}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    if (!buffer.length) {
        throw new Error('Song file empty hai.');
    }

    const start = buffer.subarray(0, 100).toString().toLowerCase();

    if (start.includes('<html') || start.includes('<!doctype')) {
        throw new Error('Song URL direct MP3 file nahi de raha.');
    }

    await fs.writeFile(output, buffer);
}

// ==================================
// GET AUDIO MESSAGE
// ==================================

function getAudio(message) {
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

// ==================================
// MIX AUDIO
// ==================================

async function mixAudio(voice, music, output) {
    await runFFmpeg([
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
    ]);
}

// ==================================
// VOICE NOTE LISTENER
// ==================================

function startListener(conn, s) {
    conn.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify' && type !== 'append') return;

        for (const msg of messages) {
            const chat = msg.key?.remoteJid;
            const id = msg.key?.id;

            if (!chat || !id || s.processing.has(id)) continue;

            const audio = getAudio(msg.message);

            if (!audio?.ptt) continue;
            if (Number(audio.seconds || 0) > 180) continue;

            const who = msg.key.fromMe
                ? 'me'
                : msg.key.participant || chat;

            const songIndex = s.picks.get(`${chat}|${who}`);

            if (songIndex === undefined) continue;

            const song = SONGS[songIndex];

            if (!song) continue;

            s.processing.add(id);

            let tempDir;

            try {
                tempDir = await fs.mkdtemp(
                    path.join(os.tmpdir(), 'sahil-bgm-')
                );

                const voiceFile = path.join(tempDir, 'voice.ogg');
                const musicFile = path.join(tempDir, 'music.mp3');
                const outputFile = path.join(tempDir, 'output.ogg');

                const voiceBuffer = await downloadVoice(audio);

                await fs.writeFile(voiceFile, voiceBuffer);

                await downloadSong(song.url, musicFile);

                await mixAudio(
                    voiceFile,
                    musicFile,
                    outputFile
                );

                const output = await fs.readFile(outputFile);

                await conn.sendMessage(
                    chat,
                    {
                        audio: output,
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true
                    },
                    { quoted: msg }
                );

            } catch (error) {
                console.error('[SAHIL BGM ERROR]', error);

                await conn.sendMessage(
                    chat,
                    {
                        text: `❌ BGM Error: ${error.message}`
                    },
                    { quoted: msg }
                ).catch(() => {});

            } finally {
                s.processing.delete(id);

                if (tempDir) {
                    await fs.rm(tempDir, {
                        recursive: true,
                        force: true
                    });
                }
            }
        }
    });
}

// ==================================
// BGM COMMAND
// ==================================

cmd({
    pattern: 'bgm',
    alias: ['backgroundmusic'],
    use: '.bgm',
    desc: 'Voice note ke peeche background music lagayein.',
    category: 'fun',
    react: '🎵',
    filename: __filename
},

async (conn, mek, m, { from, args, reply }) => {
    try {
        const s = getSession(conn);

        const who = mek.key.fromMe
            ? 'me'
            : mek.key.participant || from;

        const key = `${from}|${who}`;
        const arg = (args[0] || '').toLowerCase();

        if (arg === 'off') {
            s.picks.delete(key);

            return reply(
                '✅ Background music band kar di gayi hai.\n\n' +
                '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*'
            );
        }

        if (!arg) {
            const list = SONGS.map((song, i) =>
                `${i + 1}. ${song.name}`
            ).join('\n');

            return reply(
                `🎵 *SAHIL-MD BGM LIST*\n\n${list}\n\n` +
                'Select: .bgm 1\n' +
                'Disable: .bgm off\n\n' +
                '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*'
            );
        }

        const index = Number(arg) - 1;

        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= SONGS.length
        ) {
            return reply(
                '❌ Invalid song number. .bgm se list dekhein.'
            );
        }

        s.picks.set(key, index);

        return reply(
            `✅ *BGM SELECTED*\n\n` +
            `🎵 ${SONGS[index].name}\n\n` +
            'Ab voice note bhejein. Music automatically mix ho jayegi.\n\n' +
            '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*'
        );

    } catch (error) {
        console.error('[BGM COMMAND ERROR]', error);
        return reply(`❌ ${error.message}`);
    }
});
