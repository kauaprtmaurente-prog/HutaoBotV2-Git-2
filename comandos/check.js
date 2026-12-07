const fs = require("fs")

module.exports = {
    nome: "check",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {

            return sock.sendMessage(jid, {
                text: "🚫 Este comando só funciona em grupos."
            })

        }

        // =====================
        // DESCOBRE ALVO
        // =====================

        let alvo = null

        // Marcação

        alvo =
            msg.message?.extendedTextMessage
            ?.contextInfo
            ?.mentionedJid?.[0]

        // Resposta

        if (!alvo) {

            alvo =
                msg.message?.extendedTextMessage
                ?.contextInfo
                ?.participant

        }

        // Próprio usuário

        if (!alvo) {

            alvo =
                msg.key.participantAlt ||
                msg.key.participant ||
                msg.key.remoteJid

        }

        const grupo =
            await sock.groupMetadata(jid)

        const membro =
            grupo.participants.find(p => {

                const ids = [
                    p.id,
                    p.phoneNumber,
                    p.lid
                ].filter(Boolean)

                return ids.includes(alvo)

            })

        // =====================
        // ADM
        // =====================

        const adm =
            membro &&
            (
                membro.admin === "admin" ||
                membro.admin === "superadmin"
            )

        // =====================
        // PREMIUM
        // =====================

        let premium = false

        try {

            const gruposPremium =
                JSON.parse(
                    fs.readFileSync(
                        "./database/premium.json",
                        "utf8"
                    )
                )

            premium =
                gruposPremium.includes(jid)

        }

        catch {}

        // =====================
        // ADVERTÊNCIAS
        // =====================

        let advertencias = 0

        try {

            const dados =
                JSON.parse(
                    fs.readFileSync(
                        "./database/advertencias.json",
                        "utf8"
                    )
                )

            const usuarioAdv =
                dados.find(
                    u =>
                        u.grupo === jid &&
                        u.usuario === alvo
                )

            if (usuarioAdv) {

                advertencias =
                    usuarioAdv.quantidade

            }

        }

        catch {}

// =====================
// MUTE
// =====================

let mutado = false
let tempoRestante = ""

try {

    const mutes = JSON.parse(
        fs.readFileSync(
            "./database/mutes.json",
            "utf8"
        )
    )

    const mute = mutes.find(
        m =>
            m.grupo === jid &&
            m.usuario === alvo &&
            Number(m.expira) > Date.now()
    )

    if (mute) {

        mutado = true

        const restante =
            Number(mute.expira) -
            Date.now()

        if (restante > 0) {

            const dias =
                Math.floor(
                    restante / 86400000
                )

            const horas =
                Math.floor(
                    (restante % 86400000)
                    / 3600000
                )

            const minutos =
                Math.floor(
                    (restante % 3600000)
                    / 60000
                )

            tempoRestante =
                `${dias}d ${horas}h ${minutos}m`

        }

    }

}

catch (erro) {

    console.log(
        "ERRO CHECK MUTE:",
        erro
    )

}



const textoMute = mutado
? `

├🔇 Mutado:
│ Sim

├⏳ Tempo restante:
│ ${tempoRestante}`
: ""

await sock.sendMessage(
    jid,
    {
        text:
`┏══════•❃༺✿༻❃•══════┓
├✯ 𝐏𝐄𝐑𝐅𝐈𝐋 𝐃𝐎 𝐔𝐒𝐔𝐀́𝐑𝐈𝐎
│
├👤 Número:
│ @${alvo.split("@")[0]}
│
├👑 ADM:
│ ${adm ? "Sim" : "Não"}
│
├⭐ Premium:
│ ${premium ? "Sim" : "Não"}
│
├⚠️ Advertências:
│ ${advertencias}${textoMute}
┗══════•❃༺✿༻❃•══════┛`,
        mentions: [alvo]
    }
)

        await sock.sendMessage(
            jid,
            {
                react: {
                    text: "📊",
                    key: msg.key
                }
            }
        )

    }
}