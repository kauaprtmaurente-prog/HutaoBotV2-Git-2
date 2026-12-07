const fs = require("fs")

module.exports = {
    nome: "offadv",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            return sock.sendMessage(jid, {
                text: "⛔ Este comando só funciona em grupos."
            })
        }

        const grupo = await sock.groupMetadata(jid)

        const participante =
            msg.key.participantAlt ||
            msg.key.participant ||
            ""

        const adm = grupo.participants.find(p => {

            const ids = [
                p.id,
                p.phoneNumber
            ].filter(Boolean)

            return ids.includes(participante) &&
                (
                    p.admin === "admin" ||
                    p.admin === "superadmin"
                )
        })

        if (!adm) {
            return sock.sendMessage(jid, {
                text: "🚫 Apenas administradores podem usar este comando."
            })
        }

        const arquivo = "./database/configuracoes.json"

        let config = {}

        if (fs.existsSync(arquivo)) {

            try {
                config = JSON.parse(
                    fs.readFileSync(arquivo, "utf8")
                )
            } catch {
                config = {}
            }

        }

        if (!config[jid]) {
            config[jid] = {}
        }

        if (
    !config[jid] ||
    config[jid].adv !== true
) {

    return sock.sendMessage(jid, {
        text:
`⚠️ O sistema de advertências já está desativado.`
    })

}

        config[jid].adv = false

        fs.writeFileSync(
            arquivo,
            JSON.stringify(config, null, 2)
        )

        await sock.sendMessage(jid, {
            text:
`🔴 Sistema de advertências desativado!

⚠️ Nenhuma advertência poderá ser aplicada até que seja ativado novamente.`
        })

    }
}