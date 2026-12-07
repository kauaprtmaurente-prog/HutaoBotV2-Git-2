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

function mensagemPorcentagemDown(pct) {
    if (pct <= 15) {
        return escolherAleatoria([
            "• Quase zero, passou batido no radar 😎",
            "• Bem baixinho, tá suave 🧩",
            "• Quase nada, tá tranquilo ✨",
            "• Nível mínimo, tudo normal por aqui 👌"
        ])
    }
    if (pct <= 45) {
        return escolherAleatoria([
            "• Já tá dando umas travadas suspeitas... 🧩😏",
            "• Começou a soltar umas pérolas meio lentas 👀",
            "• Nível médio, o raciocínio deu uma engasgada 😄",
            "• Já tem uns traços bem suspeitos 🧩"
        ])
    }
    if (pct <= 75) {
        return escolherAleatoria([
            "• Pesado! O medidor de down subiu com força 🧩🔥",
            "• Já tá bem alto, impossível disfarçar agora 😂",
            "• O cérebro tá rodando em câmera lenta hoje 💀",
            "• Nível avançado detectado pelo sistema 🧩⚡"
        ])
    }
    return escolherAleatoria([
        "• Zerou o medidor de down com louvor! 🧩👑",
        "• Nível máximo detectado, não tem mais salvação! 😂🔥",
        "• Bateu no topo da tabela sem freio! 🏆🧩",
        "• Confirmadíssimo pelo sistema do bot! 💀✨"
    ])
}

module.exports = {
    nome: "down",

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
            text: `《 *Pesquisando a ficha de down* 🧩 》 @${numero}\n*Aguarde...*`,
            mentions: [alvo]
        })

        const legenda =
`🧩 *NÍVEL DOWN* 🧩 

- *Alvo:* @${numero}
- *Resultado:* *${pct}%* 🧩
${mensagemPorcentagemDown(pct)}`

        const foto = carregarFotoPorBase("down")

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