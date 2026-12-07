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
    nome: "tapa",
    descricao: "Dá um tapão cômico em outro membro do grupo.",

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
   👋 *𝐂𝐎𝐌𝐀𝐍𝐃𝐎 /𝐓𝐀𝐏𝐀* 💥
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ Marque alguém ou responda a mensagem!
├ ✦ *Exemplo:* \`/tapa @pessoa\`
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const tagAlvo = String(alvo).split("@")[0].split(":")[0]
            const mencoes = Array.from(new Set([autor, alvo]))

            const frase = tagAutor === tagAlvo
                ? `🤦‍♂️ @${tagAutor} deu um tapa na própria cara pra ver se acorda pra vida!`
                : escolher([
                    `💥 *PLAAAF!* @${tagAutor} soltou um tapão cinematográfico em @${tagAlvo} que ecoou no grupo inteiro!`,
                    `👋⚡ @${tagAutor} aplicou um tapa de realidade bem dado em @${tagAlvo}!`,
                    `💢 *TAPA DE RESPEITO!* @${tagAutor} não perdoou e mandou um tapão na orelha de @${tagAlvo}!`,
                    `🌪️ @${tagAutor} girou no estilo anime e acertou um tapa crítico em @${tagAlvo}!`
                ])

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   👋 *𝐓𝐀𝐏𝐀̃𝐎 𝐍𝐎 𝐆𝐑𝐔𝐏𝐎* 💥
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ${frase}
╰━━━•❅•°•❈•°•❅•━━━╯`

            const midia = carregarMidiaPorBase("tapa")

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
            console.log("ERRO NO COMANDO /TAPA:", err)
        }
    }
}