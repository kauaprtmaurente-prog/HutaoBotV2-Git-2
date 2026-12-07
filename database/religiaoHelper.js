const fs = require("fs")
const path = require("path")

const PASTA_MIDIA = "./midia"

function carregarMidiaPorNomes(nomesCandidatos = []) {
    if (!fs.existsSync(PASTA_MIDIA)) return null

    const exts = [".png", ".jpg", ".jpeg", ".webp"]
    const arquivos = fs.readdirSync(PASTA_MIDIA)

    for (const baseNome of nomesCandidatos) {
        if (!baseNome) continue
        const limpo = String(baseNome).toLowerCase().trim()

        for (const ext of exts) {
            const exato = path.join(PASTA_MIDIA, `${limpo}${ext}`)
            if (fs.existsSync(exato)) {
                return fs.readFileSync(exato)
            }
        }

        const achado = arquivos.find(arq => {
            const lower = arq.toLowerCase().trim()
            return lower.startsWith(limpo) && /\.(png|jpe?g|webp)$/i.test(lower)
        })

        if (achado) {
            return fs.readFileSync(path.join(PASTA_MIDIA, achado))
        }
    }

    return null
}

function obterAlvoMensagem(msg) {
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

    return {
        jid,
        alvo,
        tagAlvo,
        mentions: alvo && String(alvo).includes("@") ? [alvo] : []
    }
}

async function enviarTematico(sock, msg, { nome, emojiReacao, legenda, nomesMidia }) {
    const { jid, mentions } = obterAlvoMensagem(msg)

    try {
        if (emojiReacao) {
            await sock.sendMessage(jid, {
                react: {
                    text: emojiReacao,
                    key: msg.key
                }
            })
        }

        const imagem = carregarMidiaPorNomes(nomesMidia || [])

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
        console.log(`ERRO ${String(nome || "").toUpperCase()}:`, err)
        await sock.sendMessage(jid, {
            text: `❌ Erro ao executar */${nome}*.`
        })
    }
}

module.exports = {
    carregarMidiaPorNomes,
    obterAlvoMensagem,
    enviarTematico
}