module.exports = {
    nome: "ban",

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
`🚫 Apenas administradores podem usar o ban.`
            })
        }

        let alvo = null

        alvo =
            msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]

        if (!alvo) {

            alvo =
                msg.message?.extendedTextMessage?.contextInfo?.participant

        }

        if (!alvo) {
            return sock.sendMessage(jid, {
                text:
`❌ Marque alguém ou responda a mensagem da pessoa.

Exemplos:

/ban @usuario

ou

(responda a mensagem)
/ban`
            })
        }

        const alvoGrupo = grupo.participants.find(p => {

            const ids = [
                p.id,
                p.phoneNumber
            ].filter(Boolean)

            return ids.includes(alvo)

        })

        if (!alvoGrupo) {
            return sock.sendMessage(jid, {
                text: "❌ Usuário não encontrado no grupo."
            })
        }

        if (
            alvoGrupo.admin === "admin" ||
            alvoGrupo.admin === "superadmin"
        ) {
            return sock.sendMessage(jid, {
                text: "🚫 Não posso banir outro administrador."
            })
        }

        try {

            await sock.groupParticipantsUpdate(
                jid,
                [alvo],
                "remove"
            )

            await sock.sendMessage(jid, {
                text:
`┏━━━ ༺ 🦋 ༻ ━━━┓
┃  *𝕮𝖑𝖎𝖊𝖓𝖙𝖊 𝖋𝖆𝖙𝖆𝖑𝖎𝖟𝖆𝖉𝖔!*
┃
┃ 👤 *Alma penada:* @${alvo.split("@")[0]}
┃ 🚪 *Status:* Chutado para o além-túmulo.
┃
┃  “Opa! Mais um cliente para a Funerária
┃  Wangsheng! Já preparei o caixão com
┃  cupom de desconto. Hihi~ 💸”
┃
┃        ─── 🪦 ───
┗━━━ ༺ 🦋 ༻ ━━━┛`,
                mentions: [alvo]
            })

        } catch (err) {

            console.log(err)

            await sock.sendMessage(jid, {
                text:
`❌ Não consegui remover o usuário.

Verifique se sou administrador.`
            })

        }

    }
}