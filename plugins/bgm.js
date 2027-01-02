// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩

import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { createHash } from 'crypto';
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

let ffmpegPromise;

// ==================================
// AUTOMATIC FFMPEG DOWNLOAD
// ==================================

async function getFFmpeg() {
    if (ffmpegPromise) return ffmpegPromise;

    ffmpegPromise = (async () => {
        if (process.platform !== 'linux') {
            throw new Error('Heroku Linux server required.');
        }

        const arch = {
            x64: 'amd64',
            arm64: 'arm64'
        }[process.arch];

        if (!arch) {
            throw new Error(`Unsupported architecture: ${process.arch}`);
        }

        const folder = path.join(os.tmpdir(), 'sahil-bgm-ffmpeg');
        const binary = path.join(folder, 'ffmpeg');

        await fs.mkdir(folder, { recursive: true });

        try {
            await fs.access(binary);
            await fs.chmod(binary, 0o755);
            await run(binary, ['-version'], { timeout: 15000 });
            return binary;
        } catch {
            await fs.rm(binary, { force: true });
        }

        const url =
            `https://github.com/binmgr/ffmpeg/releases/latest/download/ffmpeg-linux-${arch}`;

        console.log('[BGM] Downloading FFmpeg...');

        const response = await fetch(url, {
            redirect: 'follow',
            signal: AbortSignal.timeout(180000)
        });

        if (!response.ok) {
            throw new Error(`FFmpeg download failed: HTTP ${response.status}`);
        }

        const buffer = Buffer.from(await response.arrayBuffer());

        if (
            buffer.length < 1000000 ||
            buffer[0] !== 0x7f ||
            buffer.toString('ascii', 1, 4) !== 'ELF'
        ) {
            throw new Error('Downloaded FFmpeg binary invalid hai.');
        }

        await fs.writeFile(binary, buffer, { mode: 0o755 });
        await fs.chmod(binary, 0o755);

        await run(binary, ['-version'], { timeout: 20000 });

        console.log('[BGM] FFmpeg ready.');

        return binary;
    })().catch(error => {
        ffmpegPromise = null;
        throw error;
    });

    return ffmpegPromise;
}

// ==================================
// SESSION
// ==================================

function getSession(conn) {
    let s = sessions.get(conn);

    if (!s) {
        s = {
            picks: new Map(),
            processing: new Set(),
            processed: new Set(),
            outputHashes: new Set(),
            outputIds: new Set()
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

    if (
        start.includes('<html') ||
        start.includes('<!doctype') ||
        start.includes('{')
    ) {
        throw new Error('URL direct MP3 file nahi de raha.');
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
    const ffmpeg = await getFFmpeg();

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

// ==================================
// VOICE NOTE LISTENER
// ==================================

function startListener(conn, s) {
    conn.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify' && type !== 'append') return;

        for (const msg of messages) {
            const chat = msg.key?.remoteJid;
            const id = msg.key?.id;

            if (!chat || !id) continue;

            const messageKey = `${chat}|${id}`;

            // Ignore already processed messages
            if (s.processed.has(messageKey)) continue;

            // Ignore our own sent output IDs
            if (s.outputIds.has(messageKey)) continue;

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

            s.processing.add(messageKey);

            let tempDir;

            try {
                tempDir = await fs.mkdtemp(
                    path.join(os.tmpdir(), 'sahil-bgm-')
                );

                const voiceFile = path.join(tempDir, 'voice.ogg');
                const musicFile = path.join(tempDir, 'music.mp3');
                const outputFile = path.join(tempDir, 'output.ogg');

                // Download original voice
                const voiceBuffer = await downloadVoice(audio);

                // Check if this audio was generated by our bot
                const voiceHash = createHash('sha256')
                    .update(voiceBuffer)
                    .digest('hex');

                if (s.outputHashes.has(voiceHash)) {
                    continue;
                }

                // Mark original message as processed
                s.processed.add(messageKey);

                if (s.processed.size > 500) {
                    const oldest = s.processed.values().next().value;
                    s.processed.delete(oldest);
                }

                await fs.writeFile(voiceFile, voiceBuffer);

                // Download background music
                await downloadSong(song.url, musicFile);

                // Mix original voice and music
                await mixAudio(
                    voiceFile,
                    musicFile,
                    outputFile
                );

                const output = await fs.readFile(outputFile);

                // Save output hash BEFORE sending.
                // This prevents the bot from processing its own reply.
                const outputHash = createHash('sha256')
                    .update(output)
                    .digest('hex');

                s.outputHashes.add(outputHash);

                if (s.outputHashes.size > 100) {
                    const oldest = s.outputHashes.values().next().value;
                    s.outputHashes.delete(oldest);
                }

                // Send only one mixed voice note
                const sent = await conn.sendMessage(
                    chat,
                    {
                        audio: output,
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true
                    },
                    { quoted: msg }
                );

                if (sent?.key?.id) {
                    const sentKey = `${chat}|${sent.key.id}`;

                    s.outputIds.add(sentKey);

                    if (s.outputIds.size > 500) {
                        const oldest = s.outputIds.values().next().value;
                        s.outputIds.delete(oldest);
                    }
                }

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
                s.processing.delete(messageKey);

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
                '✅ BGM band kar di gayi hai.\n\n' +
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
            return reply('❌ Invalid song number. .bgm se list dekhein.');
        }

        s.picks.set(key, index);

        return reply(
            `✅ *BGM SELECTED*\n\n` +
            `🎵 ${SONGS[index].name}\n\n` +
            'Ab voice note bhejein. Music automatically mix hogi.\n\n' +
            '> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*'
        );

    } catch (error) {
        console.error('[BGM COMMAND ERROR]', error);
        return reply(`❌ ${error.message}`);
    }
});
