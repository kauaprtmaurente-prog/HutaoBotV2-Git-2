const fs = require("fs")

module.exports = {
    nome: "offpalavrao",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) return

        const arquivo =
            "./database/antipalavrao.json"

        let config = {}

        if (fs.existsSync(arquivo)) {

            try {

                config = JSON.parse(
                    fs.readFileSync(
                        arquivo,
                        "utf8"
                    )
                )

            }

            catch {

                config = {}

            }

        }

        if (!config[jid]) {

            config[jid] = {}

        }

        config[jid].ativo = false

        fs.writeFileSync(
            arquivo,
            JSON.stringify(
                config,
                null,
                2
            )
        )

        await sock.sendMessage(jid, {
            text:
`❌ Sistema Anti-Palavrão desativado.`
        })

    }
}