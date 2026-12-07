module.exports = {
    nome: "ship",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        const BOT =
            "554791289210@s.whatsapp.net"

        const DONO =
            "555181746562@s.whatsapp.net"

        const mencionados =
            msg.message?.extendedTextMessage
            ?.contextInfo
            ?.mentionedJid || []

        if (mencionados.length < 2) {

            await sock.sendMessage(
                jid,
                {
                    react: {
                        text: "🚫",
                        key: msg.key
                    }
                }
            )

            return sock.sendMessage(
                jid,
                {
                    text:
`💘 Use:

/ship @pessoa1 @pessoa2`
                }
            )

        }

        const pessoa1 = mencionados[0]
        const pessoa2 = mencionados[1]

        // ====================
        // AUTO SHIP
        // ====================

        if (pessoa1 === pessoa2) {

            await sock.sendMessage(
                jid,
                {
                    text:
`┏═══════•❃❤️❃•═══════┓
┃      CUPIDO HUTAO
┗═══════•❃❤️❃•═══════┛

👤 @${pessoa1.split("@")[0]}

💖 Compatibilidade:
100%

👻 Amor próprio é importante.

Mas isso já está passando dos limites.`,
                    mentions: [pessoa1]
                }
            )

            return
        }

        // ====================
        // BOT + DONO
        // ====================

        const envolveBot =
            pessoa1 === BOT ||
            pessoa2 === BOT

        const envolveDono =
            pessoa1 === DONO ||
            pessoa2 === DONO

        if (
            envolveBot &&
            envolveDono
        ) {

            const frases = [

                "👻 Claro que deu 100%.\n\nFui criada especialmente para ele.",

                "❤️ Eu amo meu namorado.\n\nO resultado não poderia ser outro.",

                "💍 Nem o além conseguiria separar nós dois.",

                "🌸 Meu coração já pertence a ele.",

                "🩸 Compatibilidade perfeita.\n\nEra esperado."
            ]

            const frase =
                frases[
                    Math.floor(
                        Math.random() *
                        frases.length
                    )
                ]

            await sock.sendMessage(
                jid,
                {
                    text:
`┏═══════•❃❤️❃•═══════┓
┃      CUPIDO HUTAO
┗═══════•❃❤️❃•═══════┛

👤 @${pessoa1.split("@")[0]}
💘
👤 @${pessoa2.split("@")[0]}

💖 Compatibilidade:
100%

${frase}`,
                    mentions: [
                        pessoa1,
                        pessoa2
                    ]
                }
            )

            return
        }

        // ====================
        // BOT COM OUTRA PESSOA
        // ====================

        if (
            envolveBot &&
            !envolveDono
        ) {

            const frases = [

                "💔 Foi mal...\nMeu coração já tem dono.",

                "🌸 Já tenho olhos para outra pessoa.",

                "👻 Não estou procurando um relacionamento agora.",

                "💀 Nem tente competir com meu amor atual.",

                "🩸 Compatibilidade recusada."
            ]

            const frase =
                frases[
                    Math.floor(
                        Math.random() *
                        frases.length
                    )
                ]

            const porcentagem =
                Math.floor(
                    Math.random() * 25
                )

            await sock.sendMessage(
                jid,
                {
                    text:
`┏═══════•❃❤️❃•═══════┓
┃      CUPIDO HUTAO
┗═══════•❃❤️❃•═══════┛

👤 @${pessoa1.split("@")[0]}
💘
👤 @${pessoa2.split("@")[0]}

💖 Compatibilidade:
${porcentagem}%

${frase}`,
                    mentions: [
                        pessoa1,
                        pessoa2
                    ]
                }
            )

            return
        }

        // ====================
        // SHIP NORMAL
        // ====================

        const porcentagem =
            Math.floor(
                Math.random() * 101
            )

        let frase = ""

        if (porcentagem <= 20) {

            const frases = [

                "💔 Talvez seja melhor continuarem amigos.",

                "💀 Nem a Hu Tao encontrou química aqui.",

                "🥀 Os espíritos desaprovaram esse casal."
            ]

            frase =
                frases[
                    Math.floor(
                        Math.random() *
                        frases.length
                    )
                ]

        }

        else if (porcentagem <= 40) {

            const frases = [

                "🤔 Existe uma pequena chance.",

                "🌧 Vai precisar de esforço.",

                "👻 Ainda há esperança."
            ]

            frase =
                frases[
                    Math.floor(
                        Math.random() *
                        frases.length
                    )
                ]

        }

        else if (porcentagem <= 60) {

            const frases = [

                "🌸 Tem potencial.",

                "💕 Pode funcionar.",

                "✨ Talvez um encontro resolva."
            ]

            frase =
                frases[
                    Math.floor(
                        Math.random() *
                        frases.length
                    )
                ]

        }

        else if (porcentagem <= 80) {

            const frases = [

                "💖 Isso pode dar muito certo.",

                "🌹 Os espíritos aprovaram.",

                "💞 Casal promissor."
            ]

            frase =
                frases[
                    Math.floor(
                        Math.random() *
                        frases.length
                    )
                ]

        }

        else if (porcentagem <= 99) {

            const frases = [

                "💘 Quase almas gêmeas.",

                "❤️ Já podem escolher os nomes dos filhos.",

                "🌸 Casal bonito."
            ]

            frase =
                frases[
                    Math.floor(
                        Math.random() *
                        frases.length
                    )
                ]

        }

        else {

            const frases = [

                "💍 Almas destinadas uma à outra.",

                "❤️ O destino aprovou.",

                "👻 Nem a morte separa esse casal."
            ]

            frase =
                frases[
                    Math.floor(
                        Math.random() *
                        frases.length
                    )
                ]

        }

        await sock.sendMessage(
            jid,
            {
                text:
`┏═══════•❃❤️❃•═══════┓
┃      CUPIDO HUTAO
┗═══════•❃❤️❃•═══════┛

👤 @${pessoa1.split("@")[0]}
💘
👤 @${pessoa2.split("@")[0]}

💖 Compatibilidade:
${porcentagem}%

${frase}`,
                mentions: [
                    pessoa1,
                    pessoa2
                ]
            }
        )

        await sock.sendMessage(
            jid,
            {
                react: {
                    text: "💘",
                    key: msg.key
                }
            }
        )

    }
}