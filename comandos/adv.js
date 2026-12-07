const fs = require("fs")

module.exports = {
    nome: "adv",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            return
        }

        const configFile = "./database/configuracoes.json"

        let config = {}

        if (fs.existsSync(configFile)) {
            try {
                config = JSON.parse(
                    fs.readFileSync(configFile, "utf8")
                )
            } catch {
                config = {}
            }
        }

        if (
            !config[jid] ||
            config[jid].adv !== true
        ) {
            return sock.sendMessage(jid, {
                text:
`⚠️ O sistema de advertências está desativado.

Use:

/onadv`
            })
        }

        const grupo = await sock.groupMetadata(jid)

        const participante =
            msg.key.participantAlt ||
            msg.key.participant ||
            ""

        const admExecutando = grupo.participants.find(p => {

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

        if (!admExecutando) {
            return sock.sendMessage(jid, {
                text:
`🚫 Apenas administradores podem dar advertências.`
            })
        }

let alvo = null

// Se marcou alguém
alvo =
msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]

// Se respondeu mensagem
if (!alvo) {

    alvo =
    msg.message?.extendedTextMessage
    ?.contextInfo
    ?.participant

}

if (!alvo) {

    return sock.sendMessage(
        jid,
        {
            text:
`❌ Marque ou responda a mensagem de alguém.

Exemplos:

/adv @usuario

ou responda uma mensagem e use:

/adv`
        }
    )

}

        const arquivo = "./database/advertencias.json"

        let dados = []

        if (fs.existsSync(arquivo)) {
            try {
                dados = JSON.parse(
                    fs.readFileSync(arquivo, "utf8")
                )
            } catch {
                dados = []
            }
        }

        let usuario = dados.find(
            u =>
                u.grupo === jid &&
                u.usuario === alvo
        )

        if (!usuario) {
            usuario = {
                grupo: jid,
                usuario: alvo,
                quantidade: 0
            }
            dados.push(usuario)
        }

        usuario.quantidade++

        // 🔥 SALVA ADVERTÊNCIA
        fs.writeFileSync(
            arquivo,
            JSON.stringify(dados, null, 2)
        )

        // 🚨 AUTO BAN APÓS 3
        if (usuario.quantidade >= 3) {

            const membro = grupo.participants.find(p => {

                const ids = [
                    p.id,
                    p.phoneNumber
                ].filter(Boolean)

                return ids.includes(alvo)
            })

            if (
                membro &&
                membro.admin !== "admin" &&
                membro.admin !== "superadmin"
            ) {

                await sock.groupParticipantsUpdate(
                    jid,
                    [alvo],
                    "remove"
                )

                dados = dados.filter(
                    u =>
                        !(
                            u.grupo === jid &&
                            u.usuario === alvo
                        )
                )

                fs.writeFileSync(
                    arquivo,
                    JSON.stringify(dados, null, 2)
                )

                return sock.sendMessage(jid, {
                    text:
`🚨 LIMITE DE ADVERTÊNCIAS ATINGIDO!

👤 @${alvo.split("@")[0]}

📋 Total: 3 advertências

⛔ Usuário removido automaticamente do grupo.

😒 Parece que alguém colecionou advertências demais.`,
                    mentions: [alvo]
                })
            }
        }

        await sock.sendMessage(jid, {
            text:
`⚠️ Advertência aplicada!

👤 @${alvo.split("@")[0]}

📋 Total de advertências: ${usuario.quantidade}

🤨 Tá querendo coleção de advertência é?`,
            mentions: [alvo]
        })
    }
}