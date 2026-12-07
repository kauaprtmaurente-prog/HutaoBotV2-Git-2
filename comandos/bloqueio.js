const {
    normalizarNomeComando,
    bloquearComando
} = require("../database/moderacaoHelper")

async function ehAdmGrupo(sock, jid, msg) {
    if (!jid.endsWith("@g.us")) return false
    try {
        const grupo = await sock.groupMetadata(jid)
        const participante = msg.key.participantAlt || msg.key.participant || ""
        return Boolean(
            grupo.participants.find(p => {
                const ids = [p.id, p.phoneNumber, p.lid].filter(Boolean)
                return ids.includes(participante) && (p.admin === "admin" || p.admin === "superadmin")
            })
        )
    } catch {
        return false
    }
}

module.exports = {
    nome: "bloqueio",

    executar: async (sock, msg, texto = "") => {
        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            return sock.sendMessage(jid, { text: "⛔ Este comando só funciona em grupos." })
        }

        if (!(await ehAdmGrupo(sock, jid, msg))) {
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            return sock.sendMessage(jid, { text: "⛔ Apenas *administradores* podem usar */bloqueio*." })
        }

        const alvoComando = String(texto || "").trim().split(/\s+/)[1]
        if (!alvoComando) {
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            return sock.sendMessage(jid, { text: "❌ Informe o comando que deseja bloquear. Exemplo:\n*/bloqueio /castigo*" })
        }

        const cmdNormalizado = normalizarNomeComando(alvoComando)
        if (cmdNormalizado === "/desbloqueio" || cmdNormalizado === "/bloqueio") {
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            return sock.sendMessage(jid, { text: "⚠️ Você não pode bloquear os comandos */bloqueio* ou */desbloqueio*." })
        }

        const res = bloquearComando(jid, cmdNormalizado)
        await sock.sendMessage(jid, { react: { text: "🔒", key: msg.key } })
        await sock.sendMessage(jid, {
            text: res.jaBloqueado
                ? `⚠️ O comando *${res.comando}* já está bloqueado neste grupo.`
                : `🔒 *COMANDO BLOQUEADO!*\n\n• Ninguém poderá usar *${res.comando}* até que um ADM use */desbloqueio ${res.comando}*.`
        })
    }
}