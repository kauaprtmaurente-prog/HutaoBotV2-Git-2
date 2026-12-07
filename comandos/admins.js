function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

module.exports = {
    nome: "admins",
    descricao: "Lista e convoca os administradores do grupo.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid

            if (!jid.endsWith("@g.us")) {
                return sock.sendMessage(jid, {
                    text: "🚫 Este comando só funciona em grupos."
                }, { quoted: msg })
            }

            const grupo = await sock.groupMetadata(jid)

            const admins = (grupo.participants || []).filter(
                p =>
                    p.admin === "admin" ||
                    p.admin === "superadmin" ||
                    p.admin === true ||
                    p.isSuperAdmin === true
            )

            if (admins.length === 0) {
                return sock.sendMessage(jid, {
                    text: "❌ Nenhum administrador encontrado neste grupo."
                }, { quoted: msg })
            }

            const mencoes = []
            const linhas = admins.map(adm => {
                const jidMencao = adm.jid || adm.id
                const num = extrairNumero(adm.phoneNumber || adm.jid || adm.id) || String(jidMencao).split("@")[0]
                if (jidMencao) mencoes.push(jidMencao)
                const coroa = (adm.admin === "superadmin" || adm.isSuperAdmin) ? "👑 " : "🛡️ "
                return `├ ${coroa}@${num}`
            })

            const texto =
`╭━━━•❅•°•❈•°•❅•━━━╮
   👻 *𝐂𝐎𝐍𝐕𝐎𝐂𝐀𝐂̧𝐀̃𝐎 𝐃𝐎𝐒 𝐀𝐃𝐌𝐒* 🛡️
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 🩸 *Administradores convocados:*
${linhas.join("\n")}
╰━━━•❅•°•❈•°•❅•━━━╯`

            await sock.sendMessage(jid, {
                react: {
                    text: "👻",
                    key: msg.key
                }
            })

            await sock.sendMessage(jid, {
                text: texto,
                mentions: Array.from(new Set(mencoes.filter(Boolean)))
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ADMINS:", err)
        }
    }
}