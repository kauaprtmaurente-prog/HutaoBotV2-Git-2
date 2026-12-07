module.exports = {
    nome: "gpmembros",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            return sock.sendMessage(jid, {
                text: "⛔ Este comando só funciona em grupos."
            })
        }

        try {
            await sock.groupSettingUpdate(jid, "not_announcement")
            await sock.sendMessage(jid, { react: { text: "🔓", key: msg.key } })
            await sock.sendMessage(jid, {
                text: "🔓 *Grupo aberto para todos!* Agora *todos os membros* podem enviar mensagens."
            })
        } catch (err) {
            console.log("ERRO GPMEMBROS:", err)
            await sock.sendMessage(jid, {
                text: "❌ Não consegui alterar as permissões do grupo. Verifique se sou ADM."
            })
        }
    }
}