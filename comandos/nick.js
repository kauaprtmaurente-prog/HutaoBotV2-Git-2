const fs = require("fs")

module.exports = {
    nome: "nick",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        const texto =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            ""

        const usuario =
            msg.key.participant ||
            msg.key.remoteJid

        const arquivo =
            "./database/nicks.json"

        let banco = {}

        if (fs.existsSync(arquivo)) {

            try {

                banco = JSON.parse(
                    fs.readFileSync(
                        arquivo,
                        "utf8"
                    )
                )

            }

            catch {

                banco = {}

            }

        }

        // ==========================
        // SE O USUÁRIO ENVIOU UM NÚMERO
        // ==========================

        if (/^\d+$/.test(texto.trim())) {

            const numero =
                texto.trim()

            if (
                banco[usuario] &&
                banco[usuario][numero]
            ) {

                return await sock.sendMessage(
                    jid,
                    {
                        text:
                            banco[usuario][numero]
                    }
                )

            }

            return

        }

        // ==========================
        // COMANDO /NICK
        // ==========================

        const partes =
            texto.split(" ")

        const comando =
            partes[0].toLowerCase()

        if (comando !== "/nick") {
            return
        }

        const nick =
            partes.slice(1).join(" ").trim()

        if (!nick) {

            return sock.sendMessage(
                jid,
                {
                    text:
`┏═•❃༺✿༻❃•═┓
├✯ 𝐍𝐈𝐂𝐊
│
├✯ Exemplo:
│ /nick Os Brabos
│
├✯ O bot irá gerar
│ vários estilos
│ para você escolher.
┗═•❃༺✿༻❃•═┛`
                }
            )

        }

        const estilos = {

            1: `『${nick}』`,
            2: `꧁${nick}꧂`,
            3: `༒ ${nick} ༒`,
            4: `✦ ${nick} ✦`,
            5: `✧ ${nick} ✧`,
            6: `🔥 ${nick} 🔥`,
            7: `🩸 ${nick} 🩸`,
            8: `⚔️ ${nick} ⚔️`,
            9: `☠️ ${nick} ☠️`,
            10: `👑 ${nick} 👑`,
            11: `★ ${nick} ★`,
            12: `✪ ${nick} ✪`,
            13: `♛ ${nick} ♛`,
            14: `⫷ ${nick} ⫸`,
            15: `◥ ${nick} ◤`,
            16: `◤ ${nick} ◥`,
            17: `『★』${nick}『★』`,
            18: `꧁༺${nick}༻꧂`,
            19: `༒☬${nick}☬༒`,
            20: `✞ ${nick} ✞`

        }

        banco[usuario] = estilos

        fs.writeFileSync(
            arquivo,
            JSON.stringify(
                banco,
                null,
                2
            )
        )

        let lista =

`🩸 Escolha um estilo:

`

        for (const numero in estilos) {

            lista +=
`(${numero}) - ${estilos[numero]}

`

        }

        lista +=
`💬 Responda apenas com o número desejado.`

        await sock.sendMessage(
            jid,
            {
                text: lista
            }
        )

    }
}