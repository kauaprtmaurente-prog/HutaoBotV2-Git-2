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

function desembrulhar(conteudo) {
    let atual = conteudo
    while (atual) {
        if (atual.viewOnceMessage?.message) atual = atual.viewOnceMessage.message
        else if (atual.viewOnceMessageV2?.message) atual = atual.viewOnceMessageV2.message
        else if (atual.ephemeralMessage?.message) atual = atual.ephemeralMessage.message
        else break
    }
    return atual
}

function extrairSticker(msg) {
    const raiz = desembrulhar(msg.message)
    if (raiz?.stickerMessage) return raiz.stickerMessage

    const quotedBruto =
        raiz?.extendedTextMessage?.contextInfo?.quotedMessage ||
        raiz?.stickerMessage?.contextInfo?.quotedMessage

    const quoted = desembrulhar(quotedBruto)
    if (quoted?.stickerMessage) return quoted.stickerMessage

    return null
}

module.exports = {
    nome: "toimg",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const stickerMsg = extrairSticker(msg)

        if (!stickerMsg) {
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            return sock.sendMessage(jid, {
                text: "❌ Responda a uma *figurinha* com */toimg* para transformá-la em imagem."
            })
        }

        await sock.sendMessage(jid, { react: { text: "⏳", key: msg.key } })

        const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hutao-toimg-"))
        const inputWebp = path.join(tempDir, "entrada.webp")
        const outputJpg = path.join(tempDir, "saida.jpg")

        try {
            const stream = await downloadContentFromMessage(stickerMsg, "sticker")
            const chunks = []
            for await (const chunk of stream) {
                chunks.push(chunk)
            }
            const bufferSticker = Buffer.concat(chunks)

            if (!bufferSticker.length) {
                throw new Error("Buffer da figurinha vazio")
            }

            fs.writeFileSync(inputWebp, bufferSticker)

            await rodarFfmpeg([
                "-y",
                "-i", inputWebp,
                "-frames:v", "1",
                outputJpg
            ])

            const bufferImagem = fs.readFileSync(outputJpg)

            await sock.sendMessage(jid, {
                image: bufferImagem,
                caption: "🖼️ *Figurinha convertida em imagem!* ✨"
            }, { quoted: msg })

            await sock.sendMessage(jid, { react: { text: "✅", key: msg.key } })
        } catch (err) {
            console.log("ERRO /TOIMG:", err)
            await sock.sendMessage(jid, { react: { text: "🚫", key: msg.key } })
            await sock.sendMessage(jid, {
                text: "❌ Não consegui transformar essa figurinha em imagem."
            })
        } finally {
            try {
                fs.rmSync(tempDir, { recursive: true, force: true })
            } catch {}
        }
    }
}