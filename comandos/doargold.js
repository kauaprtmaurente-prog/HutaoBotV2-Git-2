const {
    resolverIdentidadeGrupo,
    carregarPerfilUnificado,
    lerBancoRpg,
    salvarBancoRpg,
    carregarImagemMidia
} = require("../database/bebidaHelper")

function extrairValorDoacao(texto = "") {
    const semComando = String(texto || "")
        .replace(/^\/doargold\b/i, "")
        .replace(/@\d+/g, " ")
        .trim()

    const match = semComando.match(/\/?\s*(\d{1,9})\b/)
    if (!match) return null

    const valor = parseInt(match[1], 10)
    return Number.isFinite(valor) && valor > 0 ? valor : null
}

module.exports = {
    nome: "doargold",

    executar: async (sock, msg, textoRecebido = "") => {
        try {
            const jid = msg.key.remoteJid
            const texto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const extInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                msg.message?.stickerMessage?.contextInfo ||
                {}

            const remetenteJid =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const destinatarioJid =
                extInfo.mentionedJid?.[0] ||
                extInfo.participant ||
                null

            const valor = extrairValorDoacao(texto)

            if (!destinatarioJid || !valor) {
                await sock.sendMessage(jid, {
                    react: { text: "⚠️", key: msg.key }
                })
                return sock.sendMessage(jid, {
                    text:
`💸 *COMO USAR /doargold*

• *Mencione o "@"* ou responda à mensagem de alguém.
• *Exemplo:* */doargold @fulano 50*
• *Também funciona:* */doargold @fulano /50* ou respondendo com */doargold 50*`
                })
            }

            const idOrigem = await resolverIdentidadeGrupo(sock, jid, remetenteJid, msg)
            const idDestino = await resolverIdentidadeGrupo(sock, jid, destinatarioJid, msg)

            if (idOrigem.numReal && idDestino.numReal && idOrigem.numReal === idDestino.numReal) {
                return sock.sendMessage(jid, {
                    text: "⚠️ Você não pode doar Golds para si mesmo!"
                })
            }

            const agora = Date.now()
            const banco = lerBancoRpg()
            const perfilOrigem = carregarPerfilUnificado(banco, idOrigem, agora)
            const perfilDestino = carregarPerfilUnificado(banco, idDestino, agora)

            if (perfilOrigem.golds < valor) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text:
`⚠️ *Saldo insuficiente para doar!* ❌

• *Valor da doação:* *${valor}$ Golds*
• *Seu saldo atual:* *${perfilOrigem.golds}$ Golds*`,
                    mentions: idOrigem.jidMencao ? [idOrigem.jidMencao] : []
                })
            }

            perfilOrigem.golds -= valor
            perfilDestino.golds += valor
            salvarBancoRpg(banco)

            await sock.sendMessage(jid, {
                react: {
                    text: "💸",
                    key: msg.key
                }
            })

            const dataObj = new Date(agora)
            const dataStr = dataObj.toLocaleDateString("pt-BR")
            const horaStr = dataObj.toLocaleTimeString("pt-BR")
            const codigoTx = `TX-${String(agora).slice(-6)}`

            const comprovante =
`╭━━━•❅•°•❈•°•❅•━━━╮
   🧾 *COMPROVANTE DE DOAÇÃO* 💸
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✅ *Status:* Pagamento concluído
├ 🆔 *Código:* \`${codigoTx}\`
├ 🕒 *Data/Hora:* *${dataStr} às ${horaStr}*
│
├ 💰 *Valor transferido:* *${valor}$ Golds*
├ 🏦 *Banco:* *HutaoBot-MD ❀*
│
├ 👤 *De (Remetente):* ${idOrigem.nomeExibido} (@${idOrigem.tagMencao})
├ 🎁 *Para (Destinatário):* ${idDestino.nomeExibido} (@${idDestino.tagMencao})
│
├ 💳 *Saldo restante de @${idOrigem.tagMencao}:* *${perfilOrigem.golds}$ Golds*
├ 🪙 *Saldo atual de @${idDestino.tagMencao}:* *${perfilDestino.golds}$ Golds*
╰━━━•❅•°•❈•°•❅•━━━╯`

            const imagemComprovante = carregarImagemMidia(["comprovante"])
            const mentions = Array.from(new Set([idOrigem.jidMencao, idDestino.jidMencao].filter(Boolean)))

            if (imagemComprovante) {
                await sock.sendMessage(jid, {
                    image: imagemComprovante,
                    caption: comprovante,
                    mentions
                })
            } else {
                await sock.sendMessage(jid, {
                    text: comprovante,
                    mentions
                })
            }
        } catch (err) {
            console.log("ERRO DOARGOLD:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao processar a doação de Golds agora."
            })
        }
    }
}