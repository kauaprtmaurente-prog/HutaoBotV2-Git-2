const fs = require("fs")
const path = require("path")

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

module.exports = {
    nome: "abracar",
    descricao: "Dá um abraço apertado em outro membro do grupo.",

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

            const tagAutor = String(autor).split("@")[0].split(":")[0]

            if (!alvo) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🫂 *𝐂𝐎𝐌𝐀𝐍𝐃𝐎 /𝐀𝐁𝐑𝐀𝐂𝐀𝐑* ✨
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ Marque alguém ou responda a mensagem!
├ ✦ *Exemplo:* \`/abracar @pessoa\`
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const tagAlvo = String(alvo).split("@")[0].split(":")[0]
            const mencoes = Array.from(new Set([autor, alvo]))

            const frase = tagAutor === tagAlvo
                ? `🫂 @${tagAutor} se deu um auto-abraço cheio de amor próprio!`
                : escolher([
                    `🫂💛 @${tagAutor} deu um abraço apertado de urso em @${tagAlvo}!`,
                    `✨🤗 @${tagAutor} chegou de surpresa e abraçou @${tagAlvo} com tudo!`,
                    `💖🫂 *ABRAÇO COLETIVO DE DOIS!* @${tagAutor} quase tirou @${tagAlvo} do chão de tanto carinho!`,
                    `🌟 @${tagAutor} mandou aquele abraço que recarrega a energia de @${tagAlvo}!`
                ])

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   🫂 *𝐌𝐎𝐌𝐄𝐍𝐓𝐎 𝐀𝐁𝐑𝐀𝐂̧𝐎* 💛
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ${frase}
╰━━━•❅•°•❈•°•❅•━━━╯`

            const midia = carregarMidiaPorBase("abracar")

            if (midia?.tipo === "video") {
                await sock.sendMessage(jid, {
                    video: midia.buffer,
                    gifPlayback: true,
                    caption: legenda,
                    mentions: mencoes
                }, { quoted: msg })
            } else if (midia?.tipo === "image") {
                await sock.sendMessage(jid, {
                    image: midia.buffer,
                    caption: legenda,
                    mentions: mencoes
                }, { quoted: msg })
            } else {
                await sock.sendMessage(jid, {
                    text: legenda,
                    mentions: mencoes
                }, { quoted: msg })
            }
        } catch (err) {
            console.log("ERRO NO COMANDO /ABRACAR:", err)
        }
    }
}