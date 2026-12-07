const fs = require("fs")
const path = require("path")
const os = require("os")
const { execFile } = require("child_process")
const { downloadContentFromMessage } = require("@whiskeysockets/baileys")

function rodarFfmpeg(args) {
    return new Promise((resolve, reject) => {
        execFile("ffmpeg", args, (err, stdout, stderr) => {
            if (err) return reject(err)
            resolve({ stdout, stderr })
        })
    })
}

function desembrulharMensagem(conteudo) {
    let atual = conteudo
    while (atual) {
        if (atual.viewOnceMessage?.message) {
            atual = atual.viewOnceMessage.message
        } else if (atual.viewOnceMessageV2?.message) {
            atual = atual.viewOnceMessageV2.message
        } else if (atual.viewOnceMessageV2Extension?.message) {
            atual = atual.viewOnceMessageV2Extension.message
        } else if (atual.ephemeralMessage?.message) {
            atual = atual.ephemeralMessage.message
        } else if (atual.documentWithCaptionMessage?.message) {
            atual = atual.documentWithCaptionMessage.message
        } else {
            break
        }
    }
    return atual
}

function extrairMidia(msg) {
    const raiz = desembrulharMensagem(msg.message)

    // 1) Mídia na própria mensagem (ex: legenda /s em vídeo ou foto)
    if (raiz?.videoMessage) {
        return {
            mediaMsg: raiz.videoMessage,
            tipo: "video"
        }
    }
    if (raiz?.imageMessage) {
        return {
            mediaMsg: raiz.imageMessage,
            tipo: "image"
        }
    }

    // 2) Mídia na mensagem respondida (quoted)
    const quotedBruto =
        raiz?.extendedTextMessage?.contextInfo?.quotedMessage ||
        raiz?.videoMessage?.contextInfo?.quotedMessage ||
        raiz?.imageMessage?.contextInfo?.quotedMessage

    const quoted = desembrulharMensagem(quotedBruto)

    if (quoted?.videoMessage) {
        return {
            mediaMsg: quoted.videoMessage,
            tipo: "video"
        }
    }
    if (quoted?.imageMessage) {
        return {
            mediaMsg: quoted.imageMessage,
            tipo: "image"
        }
    }

    return null
}

module.exports = {
    nome: "s",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const midiaInfo = extrairMidia(msg)

        if (!midiaInfo) {
            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text:
`❌ Envie uma foto ou vídeo com a legenda */s* ou responda a uma mídia digitando */s*.`
            })
        }

        await sock.sendMessage(jid, {
            react: {
                text: "⏳",
                key: msg.key
            }
        })

        const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hutao-s-"))
        const isVideo = midiaInfo.tipo === "video"
        const inputPath = path.join(tempDir, isVideo ? "entrada.mp4" : "entrada.jpg")
        const stickerPath = path.join(tempDir, "figurinha.webp")
        const audioPath = path.join(tempDir, "audio.ogg")

        try {
            const stream = await downloadContentFromMessage(
                midiaInfo.mediaMsg,
                midiaInfo.tipo
            )

            const chunks = []
            for await (const chunk of stream) {
                chunks.push(chunk)
            }
            const bufferMidia = Buffer.concat(chunks)

            if (!bufferMidia.length) {
                throw new Error("Buffer de mídia vazio")
            }

            fs.writeFileSync(inputPath, bufferMidia)

            if (isVideo) {
                // Figurinha animada com proporção natural ajustada dentro de 512x512 sem esticar
                await rodarFfmpeg([
                    "-y",
                    "-i", inputPath,
                    "-t", "7",
                    "-vf", "fps=15,scale='if(gte(iw,ih),512,-2)':'if(gte(iw,ih),-2,512)':flags=lanczos",
                    "-c:v", "libwebp",
                    "-loop", "0",
                    "-preset", "picture",
                    "-q:v", "80",
                    "-an",
                    stickerPath
                ])

                await sock.sendMessage(jid, {
                    sticker: fs.readFileSync(stickerPath)
                })

                // Áudio extraído logo abaixo da figurinha do vídeo
                try {
                    await rodarFfmpeg([
                        "-y",
                        "-i", inputPath,
                        "-t", "15",
                        "-vn",
                        "-c:a", "libopus",
                        "-b:a", "64k",
                        audioPath
                    ])

                    if (fs.existsSync(audioPath) && fs.statSync(audioPath).size > 0) {
                        await sock.sendMessage(jid, {
                            audio: fs.readFileSync(audioPath),
                            mimetype: "audio/ogg; codecs=opus",
                            ptt: false
                        })
                    }
                } catch {}
            } else {
                // Foto vira figurinha estática normal (sem áudio), respeitando a proporção
                await rodarFfmpeg([
                    "-y",
                    "-i", inputPath,
                    "-vf", "scale='if(gte(iw,ih),512,-2)':'if(gte(iw,ih),-2,512)':flags=lanczos",
                    "-c:v", "libwebp",
                    "-preset", "picture",
                    "-q:v", "85",
                    stickerPath
                ])

                await sock.sendMessage(jid, {
                    sticker: fs.readFileSync(stickerPath)
                })
            }

            await sock.sendMessage(jid, {
                react: {
                    text: "✅",
                    key: msg.key
                }
            })
        } catch (err) {
            console.log("ERRO /S:", err)

            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            await sock.sendMessage(jid, {
                text: "❌ Não consegui gerar a figurinha dessa mídia."
            })
        } finally {
            try {
                fs.rmSync(tempDir, { recursive: true, force: true })
            } catch {}
        }
    }
}