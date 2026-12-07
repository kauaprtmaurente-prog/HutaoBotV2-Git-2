const {
    extrairStickerMsg,
    adicionarFigban
} = require("../database/figbanHelper")

module.exports = {
    nome: "addfigban",
    descricao: "Cadastra uma figurinha como figurinha de banimento (FigBan).",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid

            const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage
            const stickerMsg = extrairStickerMsg(quoted) || extrairStickerMsg(msg.message)

            if (!stickerMsg) {
                await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🚫 *𝐂𝐎𝐌𝐀𝐍𝐃𝐎 /𝐀𝐃𝐃𝐅𝐈𝐆𝐁𝐀𝐍* 🖼️
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ Responda a uma *figurinha* com \`/addfigban\`
├ ✦ para registrá-la como *FigBan*.
╰━━━•❅•°•❈•°•❅•━━━╯`
                }, { quoted: msg })
            }

            const res = adicionarFigban(stickerMsg, autor)

            if (!res.ok) {
                await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
                return sock.sendMessage(jid, {
                    text: "❌ Não consegui ler os dados dessa figurinha."
                }, { quoted: msg })
            }

            await sock.sendMessage(jid, { react: { text: "✅", key: msg.key } })
            await sock.sendMessage(jid, {
                text: res.jaExistia
                    ? "⚠️ Essa figurinha já estava cadastrada como *FigBan*!"
                    :
`╭━━━•❅•°•❈•°•❅•━━━╮
   ✅ *𝐅𝐈𝐆𝐁𝐀𝐍 𝐂𝐀𝐃𝐀𝐒𝐓𝐑𝐀𝐃𝐀* 🔨
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Acesso:* Somente ADMs do grupo
├ ✦ *Como usar:* Responda à mensagem de alguém
│   ou responda à figurinha marcando \`@usuario\`.
╰━━━•❅•°•❈•°•❅•━━━╯`
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ADDFIGBAN:", err)
        }
    }
}