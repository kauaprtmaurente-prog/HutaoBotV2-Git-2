const {
    extrairNumeroLimpo,
    verificarDonoMensagem,
    removerDono
} = require("../database/donoHelper")

module.exports = {
    nome: "removerdono",
    descricao: "Remove um dono extra do bot.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const ehDono = await verificarDonoMensagem(sock, msg)

            if (!ehDono) {
                return sock.sendMessage(jid, {
                    text: "⛔ Apenas donos do bot podem usar `/removerdono`."
                }, { quoted: msg })
            }

            const ctx =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const rawAlvo = ctx.mentionedJid?.[0] || ctx.participant || null
            const texto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            let numAlvo = rawAlvo
                ? extrairNumeroLimpo(rawAlvo)
                : texto.replace(/^\/removerdono\s*/i, "").replace(/\D/g, "")

            if (rawAlvo && jid.endsWith("@g.us")) {
                try {
                    const grupo = await sock.groupMetadata(jid)
                    const membro = (grupo?.participants || []).find(p => {
                        const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                        return campos.includes(rawAlvo) || campos.some(c => extrairNumeroLimpo(c) === numAlvo)
                    })
                    if (membro) {
                        const telReal = membro.phoneNumber || membro.jid || membro.id
                        if (telReal && !String(telReal).endsWith("@lid")) {
                            numAlvo = extrairNumeroLimpo(telReal)
                        }
                    }
                } catch {}
            }

            if (!numAlvo) {
                return sock.sendMessage(jid, {
                    text: "👑 Marque a pessoa, responda a mensagem dela ou digite `/removerdono 5551999999999`."
                }, { quoted: msg })
            }

            const res = removerDono(numAlvo)
            if (!res.ok && res.motivo === "dono_principal") {
                return sock.sendMessage(jid, {
                    text: "🛡️ O dono principal do bot não pode ser removido."
                }, { quoted: msg })
            }

            if (!res.ok) {
                return sock.sendMessage(jid, {
                    text: `❌ O número *${numAlvo}* não está na lista de donos extras.`
                }, { quoted: msg })
            }

            await sock.sendMessage(jid, {
                text: `✅ O número *@${res.numero}* foi removido da lista de donos do bot.`,
                mentions: rawAlvo ? [rawAlvo] : [`${res.numero}@s.whatsapp.net`]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /REMOVERDONO:", err)
        }
    }
}