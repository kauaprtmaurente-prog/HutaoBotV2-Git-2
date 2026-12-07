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

function mensagemPorcentagemAutista(pct) {
    if (pct <= 15) {
        return escolherAleatoria([
            "• Quase nada, tá bem de boa 😎",
            "• Bem baixinho, só aquela mania leve ♾️",
            "• Quase zero, passa longe disso ✨",
            "• Nível mínimo, tá tranquilo 👌"
        ])
    }
    if (pct <= 45) {
        return escolherAleatoria([
            "• Já tem umas manias de autista... ♾️😏",
            "• Começou a organizar tudo por cor e tamanho 👀",
            "• Já dá uns sinais de hiperfoco no dia a dia 🧠",
            "• Tem umas esquisitices bem suspeitas 😄"
        ])
    }
    if (pct <= 75) {
        return escolherAleatoria([
            "• Hiperfoco ativado no talo, ninguém tira da rotina! ♾️🔥",
            "• Já tá bem alto, não gosta que mexam nas coisas dele 😂",
            "• Modo autista carregando com força total 🧠⚡",
            "• Nível alto, já vive no próprio mundinho 😎"
        ])
    }
    return escolherAleatoria([
        "• Autista raiz detectado! Hiperfoco no máximo! ♾️👑",
        "• Zerou o medidor, 100% no seu próprio universo! 🧠🔥",
        "• Nível máximo de autismo confirmado pelo sistema! 🏆♾️",
        "• Não tem jeito, é o rei do hiperfoco! ✨😂"
    ])
}

module.exports = {
    nome: "autista",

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
            text: `《 *Pesquisando a ficha de autista* ♾️ 》 @${numero}\n*Aguarde...*`,
            mentions: [alvo]
        })

        const legenda =
`♾️ *NÍVEL AUTISTA* ♾️ 

- *Alvo:* @${numero}
- *Resultado:* *${pct}%* ♾️
${mensagemPorcentagemAutista(pct)}`

        const foto = carregarFotoPorBase("autista")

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