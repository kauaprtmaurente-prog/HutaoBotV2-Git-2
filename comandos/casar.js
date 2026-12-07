const fs = require("fs")
const path = require("path")
const {
    EXIGIR_NAMORO_PARA_CASAR,
    extrairNumero,
    obterParceiroNamoro,
    obterConjuge,
    criarPedidoPendente
} = require("../database/relacionamentoHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

function carregarMidiaCasar() {
    const pasta = "./midia"
    if (!fs.existsSync(pasta)) return null

    const extsVideo = [".mp4", ".mov", ".webm", ".mkv", ".gif"]
    const extsImagem = [".jpg", ".jpeg", ".png", ".webp"]

    for (const ext of extsImagem) {
        const p = path.join(pasta, `casar${ext}`)
        if (fs.existsSync(p)) {
            return { tipo: "image", buffer: fs.readFileSync(p) }
        }
    }

    for (const ext of extsVideo) {
        const p = path.join(pasta, `casar${ext}`)
        if (fs.existsSync(p)) {
            return { tipo: "video", buffer: fs.readFileSync(p) }
        }
    }

    return null
}

async function resolverMembroGrupo(sock, jid, alvoRaw) {
    const idsExtras = []
    let jidResolvido = alvoRaw
    if (!jid.endsWith("@g.us")) return { jidResolvido, idsExtras }

    try {
        const grupo = await obterMetadataGrupoRapido(sock, jid)
        const numAlvo = extrairNumero(alvoRaw)
        const membro = (grupo?.participants || []).find(p => {
            const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
            if (campos.includes(alvoRaw)) return true
            const nums = campos.map(c => extrairNumero(c)).filter(Boolean)
            return Boolean(numAlvo && nums.includes(numAlvo))
        })

        if (membro) {
            idsExtras.push(membro.id, membro.jid, membro.lid, membro.phoneNumber)
            jidResolvido = membro.jid || membro.id || alvoRaw
        }
    } catch {}

    return { jidResolvido, idsExtras }
}

module.exports = {
    nome: "casar",
    descricao: "Pede o namorado(a) em casamento no grupo (a pessoa aceita respondendo 'sim').",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            if (!jid.endsWith("@g.us")) {
                return sock.sendMessage(jid, {
                    text: "💍 O comando `/casar` só pode ser usado dentro de grupos!"
                }, { quoted: msg })
            }

            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const contextInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const alvoRaw =
                contextInfo.mentionedJid?.[0] ||
                contextInfo.participant ||
                null

            const numAutor = extrairNumero(autor)

            if (!alvoRaw) {
                return sock.sendMessage(jid, {
                    text:
`💍 *PEDIDO DE CASAMENTO*

Marque seu namorado(a) ou responda à mensagem da pessoa para pedir em casamento!
*Exemplo:* \`/casar @pessoa\``,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const { jidResolvido: alvo, idsExtras } = await resolverMembroGrupo(sock, jid, alvoRaw)
            const numAlvo = extrairNumero(alvo)

            if (!numAlvo || numAlvo === numAutor) {
                return sock.sendMessage(jid, {
                    text: `😂 Casar consigo mesmo não dá, @${numAutor}! Marca outra pessoa do grupo.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const botNum = extrairNumero(sock.user?.id || "")
            if (numAlvo === botNum) {
                return sock.sendMessage(jid, {
                    text: `👻 A Hu Tao já é casada com o caixão e o livro de contas, @${numAutor}! Tenta outro membro.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const conjugeAutor = obterConjuge(autor)
            if (conjugeAutor) {
                return sock.sendMessage(jid, {
                    text: `💔 Calma aí, @${numAutor}! Você já está casado(a) com *@${conjugeAutor}*. Use \`/divorciar\` primeiro se quiser terminar.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const conjugeAlvo = obterConjuge(alvo)
            if (conjugeAlvo) {
                return sock.sendMessage(jid, {
                    text: `💍 @${numAlvo} já está casado(a) com *@${conjugeAlvo}*! Respeita o compromisso.`,
                    mentions: [alvo]
                }, { quoted: msg })
            }

            if (EXIGIR_NAMORO_PARA_CASAR) {
                const parceiroAutor = obterParceiroNamoro(numAutor)
                if (parceiroAutor !== numAlvo) {
                    return sock.sendMessage(jid, {
                        text: `💘 @${numAutor}, vocês precisam *namorar primeiro* antes de casar! Use \`/namorar @${numAlvo}\` e espere aceitar.`,
                        mentions: [autor, alvo]
                    }, { quoted: msg })
                }
            }

            criarPedidoPendente("casamento", jid, autor, alvo, idsExtras)

            const textoPedido =
`💍✨ *PEDIDO DE CASAMENTO NO GRUPO!* ✨💍

@${numAutor} ajoelhou e pediu @${numAlvo} em casamento!

@${numAlvo}, você aceita?
Responda *sim* (mencionando esta mensagem) para aceitar ou *não* para recusar (você tem *60 segundos*).`

            const mencoes = Array.from(new Set([autor, alvo].filter(Boolean)))
            const midia = carregarMidiaCasar()

            if (midia?.tipo === "image") {
                await sock.sendMessage(jid, {
                    image: midia.buffer,
                    caption: textoPedido,
                    mentions: mencoes
                }, { quoted: msg })
            } else if (midia?.tipo === "video") {
                await sock.sendMessage(jid, {
                    video: midia.buffer,
                    gifPlayback: true
                }, { quoted: msg })

                await sock.sendMessage(jid, {
                    text: textoPedido,
                    mentions: mencoes
                })
            } else {
                await sock.sendMessage(jid, {
                    text: textoPedido,
                    mentions: mencoes
                }, { quoted: msg })
            }
        } catch (err) {
            console.log("ERRO NO COMANDO /CASAR:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Não consegui enviar o pedido de casamento agora."
            }, { quoted: msg })
        }
    }
}