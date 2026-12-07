const fs = require("fs")
const path = require("path")

// Se true: manda o vídeo primeiro e a mensagem formatada logo embaixo (evita balão estreito)
// Se false: manda o vídeo com legenda direto
const MANDAR_VIDEO_E_TEXTO_SEPARADOS = true

function carregarMidiaPorBase(baseName) {
    const pasta = "./midia"
    if (!fs.existsSync(pasta)) return null

    const extsVideo = [".mp4", ".mov", ".webm", ".mkv", ".gif"]
    const extsImagem = [".jpg", ".jpeg", ".png", ".webp"]

    for (const ext of extsVideo) {
        const p = path.join(pasta, `${baseName}${ext}`)
        if (fs.existsSync(p)) {
            return { tipo: "video", buffer: fs.readFileSync(p) }
        }
    }

    for (const ext of extsImagem) {
        const p = path.join(pasta, `${baseName}${ext}`)
        if (fs.existsSync(p)) {
            return { tipo: "image", buffer: fs.readFileSync(p) }
        }
    }

    const encontrado = fs.readdirSync(pasta).find(f => {
        const min = f.toLowerCase().trim()
        return min.startsWith(baseName.toLowerCase()) && /\.(mp4|mov|webm|mkv|gif|jpe?g|png|webp)$/i.test(min)
    })

    if (!encontrado) return null

    const caminho = path.join(pasta, encontrado)
    const ehVideo = /\.(mp4|mov|webm|mkv|gif)$/i.test(encontrado)
    return {
        tipo: ehVideo ? "video" : "image",
        buffer: fs.readFileSync(caminho)
    }
}

function escolher(lista) {
    return lista[Math.floor(Math.random() * lista.length)]
}

function extrairTag(jid) {
    return String(jid || "").split("@")[0].split(":")[0]
}

module.exports = {
    nome: "cagar",
    descricao: "Caga no meio do chão do grupo ou em cima de alguém marcado/respondido.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const contextInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const alvo =
                contextInfo.mentionedJid?.[0] ||
                contextInfo.participant ||
                null

            const tagAutor = extrairTag(autor)
            const tagAlvo = alvo ? extrairTag(alvo) : null

            let titulo = ""
            let frase = ""
            let mencoes = [autor]

            if (alvo && tagAlvo !== tagAutor) {
                mencoes = Array.from(new Set([autor, alvo]))
                titulo = "💩 *ATAQUE SURPRESA NO GRUPO* 🚨"
                frase = escolher([
                    `@${tagAutor} perdeu completamente a compostura e cagou bem em cima de @${tagAlvo} no meio do grupo!`,
                    `@${tagAutor} mirou, não teve dó e mandou um barro histórico direto em @${tagAlvo}!`,
                    `@${tagAutor} soltou o barro sem aviso prévio e atingiu @${tagAlvo} em cheio na frente de todo mundo!`,
                    `@${tagAutor} cagou em @${tagAlvo} e saiu correndo fingindo que não foi ele!`
                ])
            } else {
                titulo = "💩 *MOMENTO BARRO NO CHÃO* 🧻"
                frase = escolher([
                    `@${tagAutor} não aguentou o tranco e cagou bem no meio do chão entre as mensagens!`,
                    `@${tagAutor} abriu a porteira ali no meio do grupo mesmo e deixou um presente no chão!`,
                    `@${tagAutor} perdeu a batalha contra o relógio e cagou no meio da sala sem nem pedir licença!`,
                    `@${tagAutor} soltou o barro no meio do chão e deixou o grupo inteiro em choque!`
                ])
            }

            const textoBonito =
`${titulo}
━━━━━━━━━━━━━━━━━━
💩 ${frase}

🧻 _Alguém passa um pano aí..._`

            const midia = carregarMidiaPorBase("cagar")

            if (midia?.tipo === "video") {
                if (MANDAR_VIDEO_E_TEXTO_SEPARADOS) {
                    await sock.sendMessage(jid, {
                        video: midia.buffer,
                        gifPlayback: true
                    }, { quoted: msg })

                    await sock.sendMessage(jid, {
                        text: textoBonito,
                        mentions: mencoes
                    })
                } else {
                    await sock.sendMessage(jid, {
                        video: midia.buffer,
                        gifPlayback: true,
                        caption: textoBonito,
                        mentions: mencoes
                    }, { quoted: msg })
                }
            } else if (midia?.tipo === "image") {
                await sock.sendMessage(jid, {
                    image: midia.buffer,
                    caption: textoBonito,
                    mentions: mencoes
                }, { quoted: msg })
            } else {
                await sock.sendMessage(jid, {
                    text: textoBonito,
                    mentions: mencoes
                }, { quoted: msg })
            }
        } catch (err) {
            console.log("ERRO NO COMANDO /CAGAR:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao executar /cagar agora."
            }, { quoted: msg })
        }
    }
}