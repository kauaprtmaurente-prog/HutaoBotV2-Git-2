const fs = require("fs")
const path = require("path")
const { registrarMedicaoCorno } = require("../database/rankCornoHelper")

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

function mensagemPorcentagemCorno(pct) {
    if (pct <= 15) {
        return escolherAleatoria([
            "• Quase nada, tá livre de chifre por enquanto 😎",
            "• Tá safe! A fidelidade tá em dia por aí 🛡️",
            "• Quase zero, pode dormir tranquilo 🐂✨",
            "• Testa limpa, sem sinal de galho 👌"
        ])
    }
    if (pct <= 45) {
        return escolherAleatoria([
            "• Fica esperto! A sua mulher te trai ou tá quase... 🐂😏",
            "• Começou a coçar a testa, abre o olho 👀",
            "• Já tem uns papos estranhos no celular dela 😂",
            "• O sinal do chifre já tá começando a apitar 🐂"
        ])
    }
    if (pct <= 75) {
        return escolherAleatoria([
            "• Cuidado! A sua mulher te trai escondido no sigilo 🐂😂",
            "• O galho já tá crescendo e raspando no teto! 🌿🔥",
            "• Nível alto de corno, tá sendo passado pra trás 👀😂",
            "• O cornômetro tá pegando fogo! 🐂💀"
        ])
    }
    return escolherAleatoria([
        "• Galho máximo! A sua mulher te trai na cara dura! 🐂👑😂",
        "• Zerou o cornômetro! Já passa na porta de lado! 😂🐂",
        "• Rei do gado confirmado! Chifre de respeito! 🏆🌿",
        "• Não tem jeito, é o maior corno do grupo! 🐂🔥😂"
    ])
}

module.exports = {
    nome: "corno",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const autor = msg.key.participantAlt || msg.key.participant || jid
        const alvo =
            msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
            msg.message?.extendedTextMessage?.contextInfo?.participant ||
            autor

        const numero = String(alvo).split("@")[0].split(":")[0]
        const pct = Math.floor(Math.random() * 101)

        if (jid && String(jid).endsWith("@g.us")) {
            registrarMedicaoCorno(jid, alvo, pct)
        }

        await sock.sendMessage(jid, {
            text: `《 *Pesquisando a ficha de corno* 🐂 》 @${numero}\n*Aguarde...*`,
            mentions: [alvo]
        })

        const legenda =
`🐂 *NÍVEL CORNO* 🐂 

- *Alvo:* @${numero}
- *Resultado:* *${pct}%* 🐂
${mensagemPorcentagemCorno(pct)}`

        const foto = carregarFotoPorBase("corno")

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