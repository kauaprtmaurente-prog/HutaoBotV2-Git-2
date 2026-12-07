const fs = require("fs")

module.exports = {
    nome: "mute",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {

            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text: "⛔ Este comando só funciona em grupos."
            })
        }

        const grupo =
            await sock.groupMetadata(jid)

        const participante =
            msg.key.participantAlt ||
            msg.key.participant ||
            ""

        const admExecutando =
            grupo.participants.find(p => {

                const ids = [
                    p.id,
                    p.phoneNumber,
                    p.lid
                ].filter(Boolean)

                return ids.includes(participante) &&
                (
                    p.admin === "admin" ||
                    p.admin === "superadmin"
                )

            })

        if (!admExecutando) {

            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text:
`🚫 Apenas administradores podem usar o sistema de mute.`
            })
        }

        const texto =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            ""

        // Busca usuário mencionado ou respondido em qualquer ordem
        const alvo =
            msg.message?.extendedTextMessage
            ?.contextInfo
            ?.mentionedJid?.[0] ||
            msg.message?.extendedTextMessage
            ?.contextInfo
            ?.participant ||
            null

        // Busca argumento de tempo em qualquer posição após /mute
        const args =
            texto.trim().split(/\s+/).slice(1)

        const tempoArg =
            args.find(parte => /^\d+[smhdw]$/i.test(parte)) || ""

        if (!alvo || !tempoArg) {

            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text:
`┏═•❃༺✿༻❃•═┓
├✯ 𝐌𝐔𝐓𝐄 𝐈𝐍𝐕𝐀́𝐋𝐈𝐃𝐎
│
├✯ 𝐄𝐱𝐞𝐦𝐩𝐥𝐨𝐬:
│ /mute @usuario 2h
│ /mute 2h @usuario
│
├✯ 𝐎𝐮 𝐫𝐞𝐬𝐩𝐨𝐧𝐝𝐚:
│ /mute 10m
│
├✯ 𝐓𝐞𝐦𝐩𝐨𝐬:
│ s = segundos
│ m = minutos
│ h = horas
│ d = dias
│ w = semanas
┗═•❃༺✿༻❃•═┛`
            })
        }

        const tempoNormalizado =
            tempoArg.toLowerCase()

        const valor =
            parseInt(tempoNormalizado, 10)

        if (
            isNaN(valor) ||
            valor <= 0
        ) {

            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text:
`┏═•❃༺✿༻❃•═┓
├✯ 𝐓𝐄𝐌𝐏𝐎 𝐈𝐍𝐕𝐀́𝐋𝐈𝐃𝐎
│
├✯ s = segundos
├✯ m = minutos
├✯ h = horas
├✯ d = dias
├✯ w = semanas
│
├✯ Exemplo:
│ /mute @usuario 2h
┗═•❃༺✿༻❃•═┛`
            })
        }

        let duracao = 0
        let textoTempo = ""

        if (tempoNormalizado.endsWith("s")) {

            duracao =
                valor * 1000

            textoTempo =
                `${valor} segundo(s)`

        }

        else if (tempoNormalizado.endsWith("m")) {

            duracao =
                valor * 60 * 1000

            textoTempo =
                `${valor} minuto(s)`

        }

        else if (tempoNormalizado.endsWith("h")) {

            duracao =
                valor * 60 * 60 * 1000

            textoTempo =
                `${valor} hora(s)`

        }

        else if (tempoNormalizado.endsWith("d")) {

            duracao =
                valor * 24 * 60 * 60 * 1000

            textoTempo =
                `${valor} dia(s)`

        }

        else if (tempoNormalizado.endsWith("w")) {

            duracao =
                valor * 7 * 24 * 60 * 60 * 1000

            textoTempo =
                `${valor} semana(s)`

        }

        else {

            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text:
`┏═•❃༺✿༻❃•═┓
├✯ 𝐓𝐄𝐌𝐏𝐎 𝐈𝐍𝐕𝐀́𝐋𝐈𝐃𝐎
│
├✯ s = segundos
├✯ m = minutos
├✯ h = horas
├✯ d = dias
├✯ w = semanas
│
├✯ Exemplo:
│ /mute @usuario 2h
┗═•❃༺✿༻❃•═┛`
            })
        }

        const arquivo =
            "./database/mutes.json"

        let dados = []

        if (
            fs.existsSync(arquivo)
        ) {

            try {

                const conteudo =
                    fs.readFileSync(
                        arquivo,
                        "utf8"
                    )

                dados =
                    conteudo.trim() === ""
                        ? []
                        : JSON.parse(conteudo)

            }

            catch {

                dados = []

            }

        }

        const jaMutado =
            dados.find(
                m =>
                    m.grupo === jid &&
                    m.usuario === alvo &&
                    m.expira > Date.now()
            )

        if (jaMutado) {

            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text:
`🔇 Este usuário já está mutado.`
            })
        }

        const expiraEm =
            Date.now() + duracao

        dados.push({

            grupo: jid,
            usuario: alvo,
            expira: expiraEm,
            avisos: 0

        })

        fs.writeFileSync(
            arquivo,
            JSON.stringify(
                dados,
                null,
                2
            )
        )

        const dataFinal =
            new Date(expiraEm)

        const horarioFinal =
            dataFinal.toLocaleString(
                "pt-BR"
            )

        await sock.sendMessage(jid, {

            text:
`┏═•❃༺✿༻❃•═┓
├✯ 𝐔𝐒𝐔𝐀́𝐑𝐈𝐎 𝐌𝐔𝐓𝐀𝐃𝐎
│
├✯ 👤 @${alvo.split("@")[0]}
│
├✯ ⏳ Duração:
│ ${textoTempo}
│
├✯ 🕒 Expira:
│ ${horarioFinal}
│
├✯ ⚠️ Todas as mensagens
│ serão removidas
│ automaticamente.
┗═•❃༺✿༻❃•═┛`,

            mentions: [alvo]

        })

    }
}