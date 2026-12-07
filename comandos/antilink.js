// comandos/antilink.js
const { definirAntilink } = require("../database/antilinkHelper")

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
    nome: "antilink",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            return sock.sendMessage(jid, { text: "⛔ Este comando só funciona em grupos." })
        }

        if (!(await ehAdmGrupo(sock, jid, msg))) {
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            return sock.sendMessage(jid, { text: "⛔ Apenas *administradores* podem ativar o */antilink*." })
        }

        definirAntilink(jid, true)
        await sock.sendMessage(jid, { react: { text: "🛡️", key: msg.key } })
        await sock.sendMessage(jid, {
            text: "🛡️ *ANTILINK ATIVADO!* Links estão *proibidos* neste grupo. Use */link* para liberar novamente."
        })
    }
}