// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃💀🚩
import { fileURLToPath } from 'url';
import path from 'path';
import axios from 'axios';
import { cmd, commands } from '../command.js';
import config from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

// ==================== SAHIL NO-PREFIX AI & COMMAND ROUTER ====================

// Matches "Sahil" / "ساحل" at message start without false-matching words like "Sahilbhai"
const SAHIL_WAKE_REGEX = /^(?:sahil\b|ساحل(?=$|[\s،,:-]))[\s،,:-]*([\s\S]*)$/i;

const CORE_NATURAL_COMMANDS = new Set([
    'menu', 'alive', 'ping', 'bot', 'owner', 'uptime',
    'sticker', 'vsticker', 'take', 'attp', 'tts',
    'tiktok', 'instagram', 'pinterest', 'apk', 'modapk',
    'lyrics', 'img', 'weather', 'praytime', 'news',
    'removebg', 'dewatermark', 'ss', 'simdata', 'fancy', 'url',
    'mute', 'unmute', 'tagall', 'hidetag', 'kick', 'promote', 'demote',
    'link', 'revoke', 'ginfo', 'updategname', 'updategdesc', 'del', 'vv',
    'joke', 'quote', 'roast', '8ball', 'compliment', 'truth',
    'dare', 'fact', 'ship', 'compatibility', 'propose', 'lovetest',
    'calculate', 'timenow', 'date', 'sgithub', 'githubstalk',
]);

// Commands kept off natural-language AI routing (still work via direct "Sahil <cmd>")
const EXCLUDED_AI_COMMANDS = new Set([
    'sahilai', 'sahilmode', 'eval', 'restart', 'update', 'ban', 'unban',
    'block', 'unblock', 'sudo', 'delsudo', 'leave', 'ik', 'msg', 'prefix', 'mode',
]);

// Greeting aliases should answer conversationally as AI when people say "Sahil hi" / "Sahil hello"
const GREETING_ALIASES = new Set(['hi', 'hello', 'start', 'salam']);

const MAX_HISTORY_CHATS = 50;
const MAX_HISTORY_TURNS = 6;
const MAX_TRACKED_IDS = 200;

const chatHistory = new Map();
const botSentIds = new Set();
const processingIds = new Set();

let runtimeSahilMode = null;

function rememberSentId(id) {
    if (!id) return;
    botSentIds.add(id);
    if (botSentIds.size > MAX_TRACKED_IDS) {
        const oldest = botSentIds.values().next().value;
        botSentIds.delete(oldest);
    }
}

function getEffectiveSahilMode(userConfig) {
    const raw = runtimeSahilMode || userConfig?.SAHIL_AI || config?.SAHIL_AI || 'all';
    const val = String(raw).toLowerCase();
    if (val === 'false' || val === 'off' || val === 'disabled') return 'off';
    if (val === 'group' || val === 'groups') return 'group';
    return 'all';
}

function getCommandList() {
    const list = [];
    for (const c of Object.values(commands || {})) {
        if (!c || c.on || !c.pattern) continue;
        const pattern = String(c.pattern).trim();
        if (!pattern || pattern.toLowerCase() === 'sahilai') continue;
        const handler =
            typeof c.function === 'function' ? c.function
            : typeof c.callback === 'function' ? c.callback
            : typeof c.handler === 'function' ? c.handler
            : typeof c.exec === 'function' ? c.exec
            : typeof c.run === 'function' ? c.run
            : null;
        if (!handler) continue;
        const aliases = Array.isArray(c.alias)
            ? c.alias.map((a) => String(a).trim()).filter(Boolean)
            : [];
        list.push({
            cmdObj: c,
            pattern,
            lowerPattern: pattern.toLowerCase(),
            aliases,
            lowerAliases: aliases.map((a) => a.toLowerCase()),
            category: String(c.category || 'misc').trim().toLowerCase(),
            desc: String(c.desc || '').replace(/\s+/g, ' ').trim(),
            handler,
        });
    }
    return list;
}

function parseSahilWakeWord(text, prefix = '.') {
    if (!text || typeof text !== 'string') return null;
    const trimmed = text.trim();
    if (!trimmed) return null;
    if (prefix && trimmed.startsWith(prefix)) return null;

    const match = trimmed.match(SAHIL_WAKE_REGEX);
    if (!match) return null;
    return { query: (match[1] || '').trim() };
}

function findDirectCommand(query, runnable, prefix = '.') {
    const trimmed = (query || '').trim();
    if (!trimmed) return null;

    const firstSplit = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
    if (!firstSplit) return null;

    let token = firstSplit[1].toLowerCase();
    const restArgs = (firstSplit[2] || '').trim();

    if (prefix && token.startsWith(prefix.toLowerCase()) && token.length > prefix.length) {
        token = token.slice(prefix.length);
    }

    for (const entry of runnable) {
        if (entry.lowerPattern === token) {
            // Single-letter pattern only fires alone so Roman Urdu words ("m", "a") go to AI
            if (token.length === 1 && restArgs) continue;
            return { entry, argsText: restArgs };
        }
    }

    for (const entry of runnable) {
        if (entry.lowerAliases.includes(token)) {
            if (token.length === 1 && restArgs) continue;
            if (GREETING_ALIASES.has(token)) continue;
            return { entry, argsText: restArgs };
        }
    }

    return null;
}

function buildCommandCatalog(runnable, query) {
    const queryWords = new Set(
        (query || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3)
    );

    const coreList = [];
    const matchedList = [];
    const seen = new Set();

    for (const entry of runnable) {
        if (EXCLUDED_AI_COMMANDS.has(entry.lowerPattern) || seen.has(entry.lowerPattern)) continue;
        seen.add(entry.lowerPattern);

        const shortDesc = entry.desc ? entry.desc.slice(0, 65) : entry.category;
        const line = `- ${entry.pattern}: ${shortDesc}`;

        if (CORE_NATURAL_COMMANDS.has(entry.lowerPattern)) {
            coreList.push(line);
            continue;
        }

        if (queryWords.size > 0) {
            const haystack = `${entry.lowerPattern} ${entry.category} ${entry.desc.toLowerCase()}`;
            for (const w of queryWords) {
                if (haystack.includes(w)) {
                    matchedList.push(line);
                    break;
                }
            }
        }
    }

    return [...coreList, ...matchedList].slice(0, 65).join('\n');
}

function extractQuotedInfo(mek, m, quoted) {
    const qObj = quoted || mek?.quoted || m?.quoted || null;
    const rawContext = mek?.message?.extendedTextMessage?.contextInfo;
    const hasQuoted = Boolean(qObj || rawContext?.quotedMessage);
    const quotedType = qObj?.mtype || (rawContext?.quotedMessage ? Object.keys(rawContext.quotedMessage)[0] : '');
    const quotedText = String(qObj?.text || rawContext?.quotedMessage?.conversation || '').slice(0, 200);
    return { hasQuoted, quotedType, quotedText };
}

function getChatHistory(chatId) {
    return chatHistory.get(chatId) || [];
}

function appendChatHistory(chatId, userText, assistantText) {
    if (!chatId) return;
    if (!chatHistory.has(chatId) && chatHistory.size >= MAX_HISTORY_CHATS) {
        const oldest = chatHistory.keys().next().value;
        chatHistory.delete(oldest);
    }
    const turns = chatHistory.get(chatId) || [];
    turns.push(
        { role: 'user', content: String(userText).slice(0, 250) },
        { role: 'assistant', content: String(assistantText).slice(0, 250) }
    );
    while (turns.length > MAX_HISTORY_TURNS) turns.shift();
    chatHistory.set(chatId, turns);
}

function parseAiJson(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;
    const stripped = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

    if (!stripped) return null;

    for (const candidate of [stripped, stripped.match(/\{[\s\S]*\}/)?.[0]]) {
        if (!candidate) continue;
        try {
            const parsed = JSON.parse(candidate);
            if (parsed && typeof parsed === 'object') return parsed;
        } catch {
            // Try next candidate or fall back to plain text reply
        }
    }

    return { type: 'reply', text: stripped };
}

async function callFreeAiApi(systemPrompt, history, userPrompt) {
    const historyBlock = history.length
        ? '\nRecent chat:\n' + history.map((h) => `${h.role === 'user' ? 'User' : 'Sahil'}: ${h.content}`).join('\n')
        : '';
    const combinedPrompt = `${systemPrompt}${historyBlock}\n\nCurrent user message: ${userPrompt}`;
    const headers = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13)' };

    // 1. Primary: Nexray Gemini (free, no API key required)
    try {
        const res = await axios.get('https://api.nexray.eu.cc/ai/gemini', {
            params: { text: combinedPrompt },
            headers,
            timeout: 18000,
        });
        const text = res.data?.result?.text || res.data?.result;
        if (res.data?.status && typeof text === 'string' && text.trim()) {
            return text.trim();
        }
    } catch (err) {
        console.warn('[SAHIL-AI] Nexray Gemini fallback:', err.message);
    }

    // 2. Secondary: Pollinations OpenAI-compatible POST (free, no API key)
    try {
        const messages = [
            { role: 'system', content: systemPrompt },
            ...history,
            { role: 'user', content: userPrompt },
        ];
        const res = await axios.post(
            'https://text.pollinations.ai/openai',
            { model: 'openai', messages },
            { headers: { ...headers, 'Content-Type': 'application/json' }, timeout: 18000 }
        );
        const text = res.data?.choices?.[0]?.message?.content;
        if (typeof text === 'string' && text.trim()) {
            return text.trim();
        }
    } catch (err) {
        console.warn('[SAHIL-AI] Pollinations POST fallback:', err.message);
    }

    // 3. Tertiary: Pollinations GET endpoint
    const res = await axios.get(`https://text.pollinations.ai/${encodeURIComponent(combinedPrompt)}`, {
        headers,
        timeout: 15000,
    });
    if (typeof res.data === 'string' && res.data.trim()) {
        return res.data.trim();
    }

    throw new Error('All free AI endpoints failed');
}

async function executeBotCommand(conn, mek, m, ctx, entry, argsText, effectivePrefix) {
    const { from, react, reply } = ctx;
    const safeReply = reply || ((txt) => conn.sendMessage(from, { text: txt }, { quoted: mek }));
    const safeReact = react || ((emoji) => conn.sendMessage(from, { react: { text: emoji, key: mek.key } }));

    if (entry.cmdObj.react) {
        safeReact(entry.cmdObj.react).catch(() => {});
    }

    const cleanArgs = (argsText || '').trim();
    const argsArr = cleanArgs ? cleanArgs.split(/\s+/) : [];
    const syntheticBody = `${effectivePrefix}${entry.pattern}${cleanArgs ? ' ' + cleanArgs : ''}`;

    const patchedCtx = {
        ...ctx,
        from,
        body: syntheticBody,
        isCmd: true,
        command: entry.pattern,
        args: argsArr,
        q: cleanArgs,
        text: cleanArgs,
        prefix: effectivePrefix,
        reply: safeReply,
        react: safeReact,
    };

    await entry.handler(conn, mek, m, patchedCtx);
}

// ---------- OWNER TOGGLE COMMAND (.sahilai on/off/group) ----------
cmd({
    pattern: 'sahilai',
    alias: ['sahilmode'],
    desc: 'Enable/disable no-prefix Sahil AI & command trigger (on/off/group)',
    category: 'settings',
    react: '🤖',
    filename: __filename,
}, async (conn, mek, m, { args, reply, isCreator, isOwner, userConfig, updateUserConfig, sanitizedNumber }) => {
    if (!isCreator && !isOwner) {
        return reply('*📛 Owner only command.*');
    }

    const current = getEffectiveSahilMode(userConfig);
    const val = (args?.[0] || '').toLowerCase();

    if (!val) {
        return reply(
            `🤖 *Sahil AI Status:* ${current.toUpperCase()}\n\n` +
            `*Usage:*\n` +
            `• \`.sahilai on\` — Groups + DMs dono mein on\n` +
            `• \`.sahilai group\` — Sirf groups mein on\n` +
            `• \`.sahilai off\` — Band karein`
        );
    }

    const mapped = val === 'on' || val === 'all' ? 'all'
        : val === 'group' || val === 'groups' ? 'group'
        : val === 'off' || val === 'disable' ? 'off'
        : null;

    if (!mapped) {
        return reply('❌ Valid options: `on`, `group`, `off`');
    }

    runtimeSahilMode = mapped;
    if (userConfig && typeof updateUserConfig === 'function') {
        try {
            userConfig.SAHIL_AI = mapped;
            await updateUserConfig(sanitizedNumber, userConfig);
        } catch (err) {
            console.warn('[SAHIL-AI] updateUserConfig failed:', err.message);
        }
    }

    return reply(`✅ *Sahil AI mode set to:* ${mapped.toUpperCase()}`);
});

// ---------- NO-PREFIX "SAHIL" BODY LISTENER ----------
cmd({
    'on': 'body',
}, async (conn, mek, m, ctx) => {
    const {
        from,
        body,
        isCmd,
        command,
        isGroup,
        isCreator,
        isOwner,
        isAdmins,
        pushname,
        quoted,
        prefix,
        userConfig,
        reply,
    } = ctx || {};

    const msgId = mek?.key?.id || m?.key?.id;
    if (msgId && (botSentIds.has(msgId) || processingIds.has(msgId))) return;

    const effectiveMode = getEffectiveSahilMode(userConfig);
    if (effectiveMode === 'off') return;
    if (effectiveMode === 'group' && !isGroup) return;

    const effectivePrefix = prefix || userConfig?.PREFIX || config?.PREFIX || '.';
    const rawText = (
        body ||
        m?.text ||
        mek?.message?.conversation ||
        mek?.message?.extendedTextMessage?.text ||
        mek?.message?.imageMessage?.caption ||
        mek?.message?.videoMessage?.caption ||
        ''
    ).trim();

    if (!rawText) return;

    const runnable = getCommandList();
    // Skip if this message already matched a real prefixed command (e.g. .ping, .sahil, .sahilai)
    if (isCmd && command && runnable.some((r) => r.lowerPattern === String(command).toLowerCase())) {
        return;
    }

    const wake = parseSahilWakeWord(rawText, effectivePrefix);
    if (!wake) return;

    const sendTrackedReply = async (text) => {
        const clean = String(text || '').trim();
        if (!clean) return;
        try {
            const sent = await conn.sendMessage(from, { text: clean }, { quoted: mek });
            rememberSentId(sent?.key?.id);
        } catch {
            if (typeof reply === 'function') await reply(clean);
        }
    };

    if (msgId) processingIds.add(msgId);
    try {
        if (!wake.query) {
            await sendTrackedReply(`Ji ${pushname || 'dost'}? Boliye, kya madad karun?`);
            return;
        }

        // 1. Direct command execution (e.g. "Sahil menu", "Sahil sticker", "Sahil weather Lahore")
        const directMatch = findDirectCommand(wake.query, runnable, effectivePrefix);
        if (directMatch) {
            await executeBotCommand(conn, mek, m, ctx, directMatch.entry, directMatch.argsText, effectivePrefix);
            return;
        }

        // 2. AI chat + natural-language command routing
        try {
            await conn.sendPresenceUpdate('composing', from);
        } catch {}

        const catalog = buildCommandCatalog(runnable, wake.query);
        const qInfo = extractQuotedInfo(mek, m, quoted);
        const chatContext = [
            `User name: ${pushname || 'Member'}`,
            `Chat type: ${isGroup ? 'Group' : 'Private DM'}`,
            `Is group admin: ${Boolean(isAdmins)}, Is bot owner: ${Boolean(isCreator || isOwner)}`,
            `Replied/quoted message: ${qInfo.hasQuoted ? `yes (${qInfo.quotedType || 'text'}${qInfo.quotedText ? `: "${qInfo.quotedText}"` : ''})` : 'no'}`,
        ].join('\n');

        const systemPrompt = `You are Sahil, a friendly, smart WhatsApp assistant inside the SAHIL-MD bot.
Match the user's language naturally (Roman Urdu, Urdu, Hindi, or English). Keep replies concise and helpful for WhatsApp. Never start your reply with the word "Sahil".

Context:
${chatContext}

Available bot commands:
${catalog}

Respond ONLY with valid JSON (no markdown fences):
1. If the user is clearly asking to run one of the bot commands above (for example making a sticker from a replied image, downloading a TikTok/Insta link, checking weather/lyrics/praytime, muting/unmuting/tagging a group, getting menu/ping/alive, telling a joke, etc.):
   {"type":"command","command":"<exact_pattern_from_list>","args":"<arguments_if_needed>"}
2. Otherwise, for normal chat, questions, coding help, advice, or casual talk:
   {"type":"reply","text":"<your natural reply>"}`;

        const history = getChatHistory(from);
        const rawAi = await callFreeAiApi(systemPrompt, history, wake.query);
        const decision = parseAiJson(rawAi);

        if (decision?.type === 'command' && typeof decision.command === 'string') {
            const targetName = decision.command.trim().toLowerCase();
            const targetEntry = !EXCLUDED_AI_COMMANDS.has(targetName)
                ? runnable.find((r) => r.lowerPattern === targetName)
                : null;

            if (targetEntry) {
                const argsText = typeof decision.args === 'string' ? decision.args.trim() : '';
                appendChatHistory(from, wake.query, `[Executed command: ${targetEntry.pattern}${argsText ? ' ' + argsText : ''}]`);
                await executeBotCommand(conn, mek, m, ctx, targetEntry, argsText, effectivePrefix);
                return;
            }
        }

        const answer = decision?.text || 'Samajh nahi aaya, thoda clear likhein.';
        appendChatHistory(from, wake.query, answer);
        await sendTrackedReply(answer);
    } catch (err) {
        console.error('[SAHIL-AI] Error:', err);
        await sendTrackedReply('Abhi AI server busy hai, thodi der baad dobara try karein.');
    } finally {
        if (msgId) processingIds.delete(msgId);
    }
});
