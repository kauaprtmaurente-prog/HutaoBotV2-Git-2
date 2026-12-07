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

function escolherAleatoria(lista) {
    return lista[Math.floor(Math.random() * lista.length)]
}

function mensagemPorcentagemLouco(pct) {
    if (pct <= 15) {
        return escolherAleatoria([
            "• Quase nada, tá com os parafusos bem apertados 😎",
            "• Tá calmo, quase zero maluquice 🤪",
            "• Bem tranquilo, tá lúcido ainda ✨",
            "• Quase nada, bate bem da cabeça 👌"
        ])
    }
    if (pct <= 45) {
        return escolherAleatoria([
            "• Já tem uns parafusos frouxos aí... 🤪😏",
            "• Começou a falar sozinho e rir do nada 👀",
            "• Nível moderado de maluquice detectado 😂",
            "• Já dá uns surtos leves do nada 🤪"
        ])
    }
    if (pct <= 75) {
        return escolherAleatoria([
            "• Perdeu o freio! Já fugiu do hospício! 🤪🔥",
            "• Nível alto de loucura, solta esse cara da jaula 😂⚡",
            "• Já tá ouvindo vozes e respondendo todas 🤪💀",
            "• Bateu o pino total, não fala nada com nada 😂"
        ])
    }
    return escolherAleatoria([
        "• Zerou o hospício! Camisa de força nele agora! 👑😂",
        "• Parafusos voaram longe! Louco de pedra confirmado! 🤪🔥",
        "• Não tem cura, é o mais maluco do grupo! 😂🔥",
        "• Internação imediata aprovada pelo sistema! 🤪✨"
    ])
}

module.exports = {
    nome: "louco",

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
            text: `《 *Pesquisando a ficha de louco* 🤪 》 @${numero}\n*Aguarde...*`,
            mentions: [alvo]
        })

        const legenda =
`🤪 *NÍVEL LOUCO* 🤪 (brincadeira)

- *Alvo:* @${numero}
- *Resultado:* *${pct}%* 🤪
${mensagemPorcentagemLouco(pct)}`

        const foto = carregarFotoPorBase("louco")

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