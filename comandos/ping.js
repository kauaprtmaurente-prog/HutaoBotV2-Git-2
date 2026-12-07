const FRASES_ROTATIVAS = [
    "Sempre por perto, rápida e pronta para o que precisar.",
    "Resposta no tempo certo para o seu grupo não perder o ritmo.",
    "Agilidade de verdade, do jeito que tem que ser.",
    "Firme, leve e sempre disponível quando você chamar.",
    "Velocidade e precisão para manter tudo fluindo sem travar."
]

module.exports = {
    nome: "ping",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const inicio = Date.now()

        await sock.sendMessage(jid, {
            react: {
                text: "⚡",
                key: msg.key
            }
        })

        const velocidadeMs = Math.max(1, Date.now() - inicio)

        const uptimeSegundos = process.uptime()
        const horas = Math.floor(uptimeSegundos / 3600)
        const minutos = Math.floor((uptimeSegundos % 3600) / 60)
        const segundos = Math.floor(uptimeSegundos % 60)

        const indiceFrase = Math.floor(Date.now() / 1000) % FRASES_ROTATIVAS.length
        const fraseDestaque = FRASES_ROTATIVAS[indiceFrase]

        await sock.sendMessage(jid, {
            text:
`┏━━━•❅•°•❈•°•❅•━━━┓
├✦ *HU TAO PING*
│
├⚡ *Velocidade de resposta:*
│ *${velocidadeMs} ms*
│
├⏳ *Tempo online:*
│ *${horas}h ${minutos}m ${segundos}s*
│
├💻 *Sistema:*
│ *Windows*
│
├🟢 *Status:*
│ *Online*
│
├👻 *IA:*
│ *Hu Tao AI*
│
├✨ *${fraseDestaque}*
┗━━━•❅•°•❈•°•❅•━━━┛`
        })
    }
}