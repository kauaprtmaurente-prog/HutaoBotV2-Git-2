module.exports = {
    nome: "gpadms",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            return sock.sendMessage(jid, {
                text: "⛔ Este comando só funciona em grupos."
            })
        }

        try {
            await sock.groupSettingUpdate(jid, "announcement")
            await sock.sendMessage(jid, { react: { text: "🔒", key: msg.key } })
            await sock.sendMessage(jid, {
                text: "🔒 *Grupo fechado para membros!* Agora apenas *administradores* podem enviar mensagens."
            })
        } catch (err) {
            console.log("ERRO GPADMS:", err)
            await sock.sendMessage(jid, {
                text: "❌ Não consegui alterar as permissões do grupo. Verifique se sou ADM."
            })
        }
    }
}