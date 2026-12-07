const fs = require("fs")
const path = require("path")

function carregarFotoPorBase(baseName) {
    const pasta = "./midia"
    if (!fs.existsSync(pasta)) return null

    const exts = [".jpg", ".jpeg", ".png", ".webp"]
    for (const ext of exts) {
        const p = path.join(pasta, `${baseName}${ext}`)
        if (fs.existsSync(p)) return fs.readFileSync(p)
    }

    const encontrado = fs.readdirSync(pasta).find(f => {
        const min = f.toLowerCase().trim()
        return min.startsWith(baseName.toLowerCase()) && /\.(jpe?g|png|webp)$/i.test(min)
    })

    return encontrado ? fs.readFileSync(path.join(pasta, encontrado)) : null
}

function mensagemPorcentagemGay(pct) {
    if (pct <= 15) return "• Quase nada, tá suave 😎"
    if (pct <= 45) return "• Tenho minhas desconfianças... 😏"
    if (pct <= 75) return "• O medidor tá subindo na resenha! 🏳️‍🌈"
    return "• Aprovado na tropa com louvor! ✨"
}

module.exports = {
    nome: "gay",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const autor = msg.key.participantAlt || msg.key.participant || jid
        const alvo =
            msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
            msg.message?.extendedTextMessage?.contextInfo?.participant ||
            autor

        const numero = String(alvo).split("@")[0].split(":")[0]
        const pct = Math.floor(Math.random() * 101)

        await sock.sendMessage(jid, {
            text: `《 *Pesquisando a ficha de gay* 🏳️‍🌈 》 @${numero}\n*Aguarde...*`,
            mentions: [alvo]
        })

        const legenda =
`🏳️‍🌈 *NÍVEL GAY* 

• *Alvo:* @${numero}
• *Resultado:* *${pct}%*
${mensagemPorcentagemGay(pct)}`

        const foto = carregarFotoPorBase("gay")

        if (foto) {
            await sock.sendMessage(jid, {
                image: foto,
                caption: legenda,
                mentions: [alvo]
            })
        } else {
            await sock.sendMessage(jid, {
                text: legenda,
                mentions: [alvo]
            })
        }
    }
}