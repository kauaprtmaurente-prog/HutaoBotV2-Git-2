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

function extrairTag(jid) {
    return String(jid || "").split("@")[0].split(":")[0]
}

module.exports = {
    nome: "laxante",
    descricao: "Dá um laxante em alguém com 50% de chance de fazer a pessoa se cagar na frente de todos.",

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

            if (!alvo) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   💊 *𝐂𝐎𝐌𝐀𝐍𝐃𝐎 /𝐋𝐀𝐗𝐀𝐍𝐓𝐄* 🧻
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ Marque alguém ou responda a mensagem!
├ ✦ *Exemplo:* \`/laxante @pessoa\`
├ 🎲 *Chance:* *50%* de fazer a pessoa se cagar na frente de todos!
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const tagAlvo = extrairTag(alvo)
            const mencoes = Array.from(new Set([autor, alvo]))

            // 50% de chance exata de fazer a outra pessoa se cagar na frente de todos
            const fezSeCagar = Math.random() < 0.5

            const frase = fezSeCagar
                ? escolher([
                    `💊💥 *EFEITO IMEDIATO (50%)!* @${tagAutor} deu um laxante turbinado para @${tagAlvo} e a pessoa se cagou inteira na frente de todo mundo!`,
                    `🚨💩 @${tagAutor} misturou o laxante no suco de @${tagAlvo} — não deu tempo nem de chegar no banheiro, cagou na frente de todos!`,
                    `🧻💀 @${tagAutor} ativou o modo turbo do laxante e @${tagAlvo} acabou se cagando ali mesmo no meio do grupo!`,
                    `🔥💩 *DEU RUIM (50%)!* O laxante de @${tagAutor} bateu forte em @${tagAlvo}, que se cagou na frente da galera inteira!`
                ])
                : escolher([
                    `🛡️😅 *ESCAPOU POR POUCO (50%)!* @${tagAutor} deu laxante para @${tagAlvo}, mas a pessoa segurou na força do ódio e não cagou!`,
                    `💊❌ O laxante de @${tagAutor} falhou feio em @${tagAlvo} — passou ileso(a) na frente de todo mundo!`,
                    `💪😤 @${tagAutor} tentou fazer @${tagAlvo} se cagar com laxante, mas o esfíncter de aço resistiu!`,
                    `🍀🧻 @${tagAutor} mandou o laxante, porém @${tagAlvo} teve sorte e saiu sem nenhum acidente no grupo!`
                ])

            const statusChance = fezSeCagar
                ? "🎯 *Resultado (50/50):* Se cagou na frente de todos!"
                : "🛡️ *Resultado (50/50):* Segurou firme e escapou!"

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   💊 *𝐑𝐎𝐋𝐄𝐓𝐀 𝐃𝐎 𝐋𝐀𝐗𝐀𝐍𝐓𝐄* 🧻
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Quem deu:* @${tagAutor}
├ 🎯 *Alvo:* @${tagAlvo}
│
├ ${frase}
│
├ ${statusChance}
╰━━━•❅•°•❈•°•❅•━━━╯`

            const midia = carregarMidiaPorBase("laxante")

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
            console.log("ERRO NO COMANDO /LAXANTE:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao aplicar o laxante agora."
            }, { quoted: msg })
        }
    }
}