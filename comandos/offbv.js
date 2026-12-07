const fs = require("fs")

module.exports = {
    nome: "offbv",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        let config = {}

        try {

            config = JSON.parse(
                fs.readFileSync(
                    "./database/boasvindas.json",
                    "utf8"
                )
            )

        } catch {}

        config[jid] = {
            ativo: false
        }

        fs.writeFileSync(
            "./database/boasvindas.json",
            JSON.stringify(
                config,
                null,
                2
            )
        )

        await sock.sendMessage(
            jid,
            {
                text:
"🩸 Boas-vindas da Hu Tao desativadas."
            }
        )
    }
}