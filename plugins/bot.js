// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩
import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd, commands } from '../command.js';
import config from '../config.js';

const __filename = fileURLToPath(import.meta.url);

// Gemini key: config.js / env mein ho to wahi use hogi
const GEMINI_KEY = config?.GEMINI_API_KEY || process.env.GEMINI_API_KEY || 'AQ.Ab8RN6KFmG2eHnynSzhfggJ1-kwWtnaQx0uPwKFEnZumNAYNwQ';
const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

console.log('[SAHIL] bot plugin loaded');

// ==================== .BOT COMMAND ====================
cmd({
    pattern: "bot",
    alias: ["start", "hi", "hello"],
    desc: "Check if bot is active",
    react: "✅",
    category: "main",
    filename: __filename,
},
async (conn, mek, m, { from, reply }) => {
    try {
        const message = `╭━━━━━━━━━━━━━━━╮
│   ✅ *ʙᴏᴛ ɪꜱ ᴀᴄᴛɪᴠᴇ*
╰━━━━━━━━━━━━━━━╯

ʜᴇʟʟᴏ! 👋 ɪ ᴀᴍ ᴀ ꜰᴀꜱᴛ & ᴘᴏᴡᴇʀꜰᴜʟ
ᴡʜᴀᴛꜱᴀᴘᴘ ʙᴏᴛ ᴡɪᴛʜ ᴀᴍᴀᴢɪɴɢ ꜰᴇᴀᴛᴜʀᴇꜱ 🚀

╭─❏ *ᴄᴏᴍᴍᴀɴᴅꜱ* ❏
│
│ ◈ ᴛʏᴘᴇ *.ᴍᴇɴᴜ* ➜ ᴀʟʟ ᴄᴏᴍᴍᴀɴᴅꜱ
│ ◈ ᴛʏᴘᴇ *.ᴘɪɴɢ* ➜ ᴄʜᴇᴄᴋ ꜱᴘᴇᴇᴅ
│ ◈ ᴛʏᴘᴇ *.ᴜᴘᴅᴀᴛᴇ* ➜ ʟᴀᴛᴇꜱᴛ ᴠᴇʀꜱɪᴏɴ
│ ◈ ᴛʏᴘᴇ *Sahil ...* ➜ ᴀɪ & ᴄᴏᴍᴍᴀɴᴅꜱ
│
╰─────────────────

*ᴛʏᴘᴇ .ᴍᴇɴᴜ ᴛᴏ ꜱᴛᴀʀᴛ* 🎉
> *© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩*`;

        await conn.sendMessage(from, {
            text: message,
            contextInfo: {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363429608867836@newsletter',
                    newsletterName: 'ᴍɪɴɪ ʙᴏᴛ',
                    serverMessageId: 143
                }
            }
        }, { quoted: mek });

    } catch (error) {
        console.error("Error:", error);
        reply("❌ ᴇʀʀᴏʀ!");
    }
});

// ==================== SAHIL NO-PREFIX AI ====================
const SAHIL_WAKE_REGEX = /^(?:sahil\b|ساحل(?=$|[\s،,:-]))[\s،,:-]*([\s\S]*)$/i;
const EXCLUDED_AI_COMMANDS = new Set([
    'sahilai', 'eval', 'restart', 'update', 'ban', 'unban', 'block', 'unblock',
    'sudo', 'delsudo', 'leave', 'msg', 'prefix', 'mode',
]);
const GREETINGS = new Set(['hi', 'hello', 'start', 'salam']);
const chatHistory = new Map();
let runtimeMode = null;

function getMode(userConfig) {
    const val = String(runtimeMode || userConfig?.SAHIL_AI || config?.SAHIL_AI || 'all').toLowerCase();
    if (['false', 'off', 'disabled'].includes(val)) return 'off';
    return val.startsWith('group') ? 'group' : 'all';
}

function getCommandList() {
    return Object.values(commands || {})
        .filter((c) => c && !c.on && c.pattern)
        .map((c) => ({
            cmdObj: c,
            name: String(c.pattern).toLowerCase(),
            aliases: (Array.isArray(c.alias) ? c.alias : []).map((a) => String(a).toLowerCase()),
            desc: String(c.desc || c.category || '').slice(0, 60),
            handler: c.function || c.callback || c.handler || c.exec || c.run,
        }))
        .filter((c) => typeof c.handler === 'function');
}

async function runCommand(conn, mek, m, ctx, entry, argsText) {
    const prefix = ctx.prefix || config?.PREFIX || '.';
    const q = (argsText || '').trim();
    if (entry.cmdObj.react) {
        conn.sendMessage(ctx.from, { react: { text: entry.cmdObj.react, key: mek.key } }).catch(() => {});
    }
    await entry.handler(conn, mek, m, {
        ...ctx,
        body: `${prefix}${entry.name}${q ? ' ' + q : ''}`,
        isCmd: true,
        command: entry.name,
        args: q ? q.split(/\s+/) : [],
        q,
        text: q,
        prefix,
        reply: ctx.reply || ((t) => conn.sendMessage(ctx.from, { text: t }, { quoted: mek })),
    });
}

async function askGemini(systemPrompt, history, userText) {
    for (const model of GEMINI_MODELS) {
        try {
            const res = await axios.post(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
                {
                    systemInstruction: { parts: [{ text: systemPrompt }] },
                    contents: [...history, { role: 'user', parts: [{ text: userText }] }],
                },
                { headers: { 'x-goog-api-key': GEMINI_KEY }, timeout: 25000 }
            );
            const text = (res.data?.candidates?.[0]?.content?.parts || [])
                .filter((p) => !p.thought)
                .map((p) => p.text || '')
                .join('')
                .trim();
            if (text) return text;
        } catch (err) {
            console.warn(`[SAHIL-AI] ${model} failed:`, err.response?.data?.error?.message || err.message);
        }
    }
    throw new Error('Gemini failed');
}

// ---------- .sahilai on/off/group ----------
cmd({
    pattern: 'sahilai',
    alias: ['sahilmode'],
    desc: 'Sahil AI on/off/group',
    category: 'settings',
    react: '🤖',
    filename: __filename,
}, async (conn, mek, m, { args, reply, isCreator, isOwner, userConfig, updateUserConfig, sanitizedNumber }) => {
    if (!isCreator && !isOwner) return reply('*📛 Owner only command.*');
    const val = (args?.[0] || '').toLowerCase();
    const mode = { on: 'all', all: 'all', group: 'group', off: 'off' }[val];
    if (!mode) return reply(`🤖 Status: ${getMode(userConfig).toUpperCase()}\nUse: .sahilai on / group / off`);

    runtimeMode = mode;
    if (userConfig && typeof updateUserConfig === 'function') {
        userConfig.SAHIL_AI = mode;
        await updateUserConfig(sanitizedNumber, userConfig).catch?.(() => {});
    }
    return reply(`✅ Sahil AI: ${mode.toUpperCase()}`);
});

// ---------- "Sahil ..." listener ----------
cmd({ on: 'body' }, async (conn, mek, m, ctx) => {
    const { from, body, isGroup, pushname, userConfig } = ctx || {};
    const mode = getMode(userConfig);
    if (mode === 'off' || (mode === 'group' && !isGroup)) return;

    const rawText = (body || m?.text || mek?.message?.conversation || mek?.message?.extendedTextMessage?.text || '').trim();
    const match = rawText.match(SAHIL_WAKE_REGEX);
    if (!match) return;

    const query = match[1].trim();
    const send = (text) => conn.sendMessage(from, { text }, { quoted: mek });

    try {
        if (!query) return await send(`Ji ${pushname || 'dost'}? Boliye.`);

        const list = getCommandList();
        const [first, ...rest] = query.split(/\s+/);
        const token = first.toLowerCase().replace(/^\./, '');
        const direct = !GREETINGS.has(token) && token.length > 1 &&
            list.find((c) => c.name === token || c.aliases.includes(token));
        if (direct) return await runCommand(conn, mek, m, ctx, direct, rest.join(' '));

        const allowed = list.filter((c) => !EXCLUDED_AI_COMMANDS.has(c.name));
        const system = `You are Sahil, a friendly WhatsApp assistant. Reply in the user's language, short.
Commands:
${allowed.slice(0, 80).map((c) => `${c.name}: ${c.desc}`).join('\n')}
If the user clearly wants one of these commands, reply ONLY: CMD|name|arguments
Otherwise reply normally.`;

        const history = chatHistory.get(from) || [];
        const answer = await askGemini(system, history, query);

        const call = answer.match(/^CMD\|([^|\n]+)\|?(.*)$/);
        if (call) {
            const entry = allowed.find((c) => c.name === call[1].trim().toLowerCase());
            if (entry) return await runCommand(conn, mek, m, ctx, entry, call[2]);
        }

        chatHistory.set(from, [...history,
            { role: 'user', parts: [{ text: query }] },
            { role: 'model', parts: [{ text: answer }] },
        ].slice(-6));
        await send(answer);
    } catch (err) {
        console.error('[SAHIL-AI]', err.message);
        await send('Abhi AI busy hai, thodi der baad try karein.');
    }
});
