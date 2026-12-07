const fs = require("fs")
const path = require("path")

const PASTA_MIDIA = "./midia"

function carregarMidiaPorNome(baseNome) {
    if (!fs.existsSync(PASTA_MIDIA)) return null

    const exts = [".png", ".jpg", ".jpeg", ".webp"]
    for (const ext of exts) {
        const exato = path.join(PASTA_MIDIA, `${baseNome}${ext}`)
        if (fs.existsSync(exato)) {
            return fs.readFileSync(exato)
        }
    }

    const arquivos = fs.readdirSync(PASTA_MIDIA)
    const achado = arquivos.find(arq => {
        const lower = arq.toLowerCase().trim()
        return lower.startsWith(baseNome.toLowerCase()) && /\.(png|jpe?g|webp)$/i.test(lower)
    })

    if (achado) {
        return fs.readFileSync(path.join(PASTA_MIDIA, achado))
    }

    return null
}

function obterDescricaoTherian(pct) {
    if (pct <= 15) return "Quase nada no instinto animal, bem pé no chão."
    if (pct <= 40) return "De vez em quando solta um instinto mais selvagem."
    if (pct <= 70) return "Metade humano, metade instinto conectadíssimo com a natureza."
    if (pct <= 90) return "O espírito animal já tá gritando forte por aqui!"
    return "Nível máximo de instinto therian liberado!"
}

module.exports = {
    nome: "therian",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const extInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                msg.message?.stickerMessage?.contextInfo ||
                {}

            const remetente =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const alvo =
                extInfo.mentionedJid?.[0] ||
                extInfo.participant ||
                remetente

            const tagAlvo = String(alvo || "")
                .split("@")[0]
                .split(":")[0]

            const porcentagem = Math.floor(Math.random() * 101)
            const frase = obterDescricaoTherian(porcentagem)

            await sock.sendMessage(jid, {
                react: {
                    text: "🐺",
                    key: msg.key
                }
            })

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   🐺 *NÍVEL THERIAN* 🐾
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Alvo:* @${tagAlvo}
├ ✦ *Porcentagem:* *${porcentagem}%*
│
├ ✦ *Análise:*
│   ${frase}
╰━━━•❅•°•❈•°•❅•━━━╯`

            const mentions = alvo && String(alvo).includes("@") ? [alvo] : []
            const imagem = carregarMidiaPorNome("therian")

            if (imagem) {
                await sock.sendMessage(jid, {
                    image: imagem,
                    caption: legenda,
                    mentions
                })
            } else {
                await sock.sendMessage(jid, {
                    text: legenda,
                    mentions
                })
            }
        } catch (err) {
            console.log("ERRO THERIAN:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao executar */therian*."
            })
        }
    }
}