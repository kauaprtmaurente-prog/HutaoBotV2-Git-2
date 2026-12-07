module.exports = {

    nome: "rebaixar",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {

            return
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
            "demote"
        )

        const admin =
            msg.key.participant

        await sock.sendMessage(
            jid,
            {
                text:
`🩸 @${usuario.split("@")[0]}

Agora voltou a ser membro comum.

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