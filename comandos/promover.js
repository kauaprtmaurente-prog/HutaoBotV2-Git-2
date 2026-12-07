module.exports = {

    nome: "promover",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {

            return await sock.sendMessage(
                jid,
                {
                    text: "❌ Apenas grupos."
                }
            )

        }

let usuario = null

// Se respondeu mensagem
usuario =
    msg.message?.extendedTextMessage
        ?.contextInfo
        ?.participant

// Se marcou alguém
if (!usuario) {

    usuario =
        msg.message?.extendedTextMessage
            ?.contextInfo
            ?.mentionedJid?.[0]

}

if (!usuario) {

    return await sock.sendMessage(
        jid,
        {
            text:
            "❌ Marque ou responda a mensagem de alguém."
        }
    )

}

        await sock.groupParticipantsUpdate(
            jid,
            [usuario],
            "promote"
        )

        const admin =
            msg.key.participant

        await sock.sendMessage(
            jid,
            {
                text:
`✨ @${usuario.split("@")[0]}

Promovido(a) a administrador com sucesso!

👑 Responsável:
@${admin.split("@")[0]}`,
                mentions: [
                    usuario,
                    admin
                ]
            }
        )

    }

}