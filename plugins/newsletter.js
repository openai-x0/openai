// 𝐒𝐀𝐇𝐈𝐋-𝐌𝐃•𓆪💀🚩
import { fileURLToPath } from 'url';
import path from 'path';
import { cmd } from '../command.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const S_WHATSAPP_NET = '@s.whatsapp.net';
const MEX_METADATA_QUERY_ID = '6563316087068696';

async function resolveChannelJid(conn, inviteId) {
    try {
        const variables = { fetch_creation_time: true, fetch_full_image: true, fetch_viewer_metadata: true, input: { key: inviteId, type: 'INVITE' } };
        const result = await conn.query({
            tag: 'iq',
            attrs: { id: conn.generateMessageTag(), type: 'get', to: S_WHATSAPP_NET, xmlns: 'w:mex' },
            content: [{ tag: 'query', attrs: { query_id: MEX_METADATA_QUERY_ID }, content: Buffer.from(JSON.stringify({ variables }), 'utf-8') }]
        });
        const child = Array.isArray(result?.content) ? result.content.find(c => c && c.tag === 'result') : null;
        if (!child || child.content == null) return null;
        const raw = Buffer.isBuffer(child.content) ? child.content.toString('latin1') : (typeof child.content === 'string' ? child.content : '');
        if (!raw) return null;
        try {
            const res = JSON.parse(raw)?.data?.xwa2_newsletter;
            if (res?.id) return res.id;
        } catch (e) {}
        const m = raw.match(/(120363\d{12})@newsletter/) || raw.match(/(120363\d{12})/);
        return m ? m[1] + '@newsletter' : null;
    } catch (e) {
        return null;
    }
}

const ID_USAGE =
    '❌ *Invalid link.*\n\n' +
    '*Examples:*\n' +
    '`.id` — ID of this chat\n' +
    '`.id https://chat.whatsapp.com/xxxxxxxxx` — group ID from link\n' +
    '`.id https://whatsapp.com/channel/xxxxxxxxx` — channel ID from link';

cmd({
  pattern: "id",
  alias: ["newsletter", "cid", "gid", "gcid"],
  react: "📡",
  desc: "Get chat, group or channel ID (plain ID only)",
  category: "whatsapp",
  use: ".id [group link | channel link]",
  filename: __filename
}, async (conn, mek, m, {
  from,
  args,
  q,
  reply
}) => {
  try {
    const input = String(q || '').trim();
    if (!input) {
        const jid = from || mek?.key?.remoteJid || m?.chat;
        if (!jid) return reply("❌ Could not get the chat ID.");
        return reply(jid);
    }
    const channelMatch = input.match(/whatsapp\.com\/channel\/([\w-]+)/i);
    if (channelMatch) {
        const channelJid = await resolveChannelJid(conn, channelMatch[1]);
        if (!channelJid) return reply("❌ Channel not found or inaccessible.");
        return reply(channelJid);
    }
    const groupMatch = input.match(/chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]+)/i);
    if (groupMatch) {
        let groupInfo;
        try {
            groupInfo = await conn.groupGetInviteInfo(groupMatch[1]);
        } catch (e) {
            return reply("❌ Group not found. The link may be invalid or expired.");
        }
        const groupJid = groupInfo?.id;
        if (!groupJid) return reply("❌ Group not found. The link may be invalid or expired.");
        return reply(groupJid.endsWith('@g.us') ? groupJid : groupJid + '@g.us');
    }
    return reply(ID_USAGE);
  } catch (error) {
    console.error("❌ Error in .cid plugin:", error);
    reply("⚠️ An unexpected error occurred.");
  }
});
