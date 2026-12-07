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

function mensagemPorcentagemPcd(pct) {
    if (pct <= 15) {
        return escolherAleatoria([
            "• Quase zero, tá firme e forte 😎",
            "• Bem baixo, passou longe da vaga preferencial ♿",
            "• Quase nada, tá inteiro 👌",
            "• Nível mínimo, tudo funcionando 100% ✨"
        ])
    }
    if (pct <= 45) {
        return escolherAleatoria([
            "• Já tá quase pegando a carteirinha preferencial... ♿😏",
            "• Começou a dar umas mancadas suspeitas 👀",
            "• Nível médio, já tá olhando a vaga azul 😄",
            "• Tá meio torto das ideias já ♿"
        ])
    }
    if (pct <= 75) {
        return escolherAleatoria([
            "• Já pode estacionar na vaga preferencial sem medo! ♿🔥",
            "• Nível alto, a perícia médica já aprovava 😂",
            "• Subiu forte no medidor PCD ⚡",
            "• Já tá precisando de acompanhamento especial 😎"
        ])
    }
    return escolherAleatoria([
        "• Aprovado no INSS com 100% de certeza! ♿👑",
        "• Zerou o medidor PCD, vaga garantida na porta! 🏆😂",
        "• Nível máximo detectado, já tem direito a benefício! 🔥♿",
        "• Confirmado pelo laudo oficial do bot! ✨😎"
    ])
}

module.exports = {
    nome: "pcd",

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
            text: `《 *Pesquisando a ficha de pcd* ♿ 》 @${numero}\n*Aguarde...*`,
            mentions: [alvo]
        })

        const legenda =
`♿ *NÍVEL PCD* ♿ 

- *Alvo:* @${numero}
- *Resultado:* *${pct}%* ♿
${mensagemPorcentagemPcd(pct)}`

        const foto = carregarFotoPorBase("pcd")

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