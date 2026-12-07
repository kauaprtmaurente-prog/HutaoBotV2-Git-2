const {
    normalizarNomeComando,
    desbloquearComando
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
    nome: "desbloqueio",

    executar: async (sock, msg, texto = "") => {
        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            return sock.sendMessage(jid, { text: "⛔ Este comando só funciona em grupos." })
        }

        if (!(await ehAdmGrupo(sock, jid, msg))) {
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            return sock.sendMessage(jid, { text: "⛔ Apenas *administradores* podem usar */desbloqueio*." })
        }

        const alvoComando = String(texto || "").trim().split(/\s+/)[1]
        if (!alvoComando) {
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            return sock.sendMessage(jid, { text: "❌ Informe o comando que deseja desbloquear. Exemplo:\n*/desbloqueio /castigo*" })
        }

        const cmdNormalizado = normalizarNomeComando(alvoComando)
        const res = desbloquearComando(jid, cmdNormalizado)

        if (!res.ok) {
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            return sock.sendMessage(jid, { text: `⚠️ O comando *${cmdNormalizado}* não está bloqueado neste grupo.` })
        }

        await sock.sendMessage(jid, { react: { text: "🔓", key: msg.key } })
        await sock.sendMessage(jid, {
            text: `🔓 *COMANDO DESBLOQUEADO!*\n\n• O comando *${res.comando}* foi liberado para uso novamente.`
        })
    }
}