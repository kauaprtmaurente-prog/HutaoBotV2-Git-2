const {
    lerBancoRpg,
    salvarBancoRpg,
    obterJogador,
    extrairNumeroRpg
} = require("../database/rpgHelper")
const { verificarDonoMensagem } = require("../database/donoHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

async function resolverAlvoGold(sock, msg, argsTexto) {
    const jid = msg.key.remoteJid
    const ctx =
        msg.message?.extendedTextMessage?.contextInfo ||
        msg.message?.imageMessage?.contextInfo ||
        msg.message?.videoMessage?.contextInfo ||
        {}

    const rawAlvo = ctx.mentionedJid?.[0] || ctx.participant || null

    if (rawAlvo) {
        let num = extrairNumeroRpg(rawAlvo)
        if (jid.endsWith("@g.us")) {
            try {
                const grupo = await obterMetadataGrupoRapido(sock, jid)
                const membro = (grupo?.participants || []).find(p => {
                    const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                    return campos.includes(rawAlvo) || campos.some(c => extrairNumeroRpg(c) === num)
                })
                if (membro) {
                    const telReal = membro.phoneNumber || membro.jid || membro.id
                    if (telReal && !String(telReal).endsWith("@lid")) {
                        num = extrairNumeroRpg(telReal)
                    }
                }
            } catch {}
        }
        return {
            jidAlvo: rawAlvo,
            chaveRpg: num ? `${num}@s.whatsapp.net` : rawAlvo,
            numero: num
        }
    }

    const tokens = String(argsTexto || "").trim().split(/\s+/).filter(Boolean)
    const tokenTelefone = tokens.find(t => t.replace(/\D/g, "").length >= 10)
    if (tokenTelefone) {
        const num = extrairNumeroRpg(tokenTelefone)
        return {
            jidAlvo: `${num}@s.whatsapp.net`,
            chaveRpg: `${num}@s.whatsapp.net`,
            numero: num
        }
    }

    return null
}

function extrairValorGold(argsTexto, temAlvoMentionOuReply) {
    let trabalho = String(argsTexto || "").replace(/@\S+/g, "").trim()
    if (!temAlvoMentionOuReply) {
        trabalho = trabalho.replace(/\b\d{10,15}\b/, "").trim()
    }
    const matchNum = trabalho.match(/\d+/)
    if (!matchNum) return null
    const valor = parseInt(matchNum[0], 10)
    return Number.isFinite(valor) && valor > 0 ? valor : null
}

module.exports = {
    nome: "remgold",
    descricao: "Remove golds da carteira de um jogador (exclusivo para donos do bot).",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const ehDono = await verificarDonoMensagem(sock, msg)

            if (!ehDono) {
                return sock.sendMessage(jid, {
                    text: "⛔ Apenas donos do bot podem usar `/remgold`."
                }, { quoted: msg })
            }

            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const argsTexto = textoBruto.replace(/^\/(remgold|removegold|tirargold)\s*/i, "").trim()
            const ctx = msg.message?.extendedTextMessage?.contextInfo || {}
            const temAlvoMentionOuReply = Boolean(ctx.mentionedJid?.[0] || ctx.participant)

            const alvo = await resolverAlvoGold(sock, msg, argsTexto)
            const valor = extrairValorGold(argsTexto, temAlvoMentionOuReply)

            if (!alvo || !valor) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   💸 *𝐂𝐎𝐌𝐀𝐍𝐃𝐎 /𝐑𝐄𝐌𝐆𝐎𝐋𝐃* 🛡️
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Como retirar golds:*
│   \`/remgold @pessoa 500\`
│   \`/remgold 5551981746562 500\`
│   *(ou responda a msg)* \`/remgold 500\`
╰━━━•❅•°•❈•°•❅•━━━╯`
                }, { quoted: msg })
            }

            const agora = Date.now()
            const banco = lerBancoRpg()
            const perfil = obterJogador(banco, alvo.chaveRpg, agora)
            perfil.golds = Number(perfil.golds || 0)

            const removidoReal = Math.min(perfil.golds, valor)
            perfil.golds = Math.max(0, perfil.golds - valor)

            salvarBancoRpg(banco)

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   💸🛡️ *𝐆𝐎𝐋𝐃𝐒 𝐑𝐄𝐌𝐎𝐕𝐈𝐃𝐎𝐒* 🛡️💸
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Jogador:* @${alvo.numero}
├ 🔢 *Retirado:* *-${removidoReal.toLocaleString("pt-BR")} golds*
├ 👛 *Carteira atual:* *${perfil.golds.toLocaleString("pt-BR")} golds*
├ ⛏️ *Picareta:* *#${perfil.picaretaNumero} ${perfil.picaretaNome.replace(/^\d+\s*-\s*/, "")}*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [alvo.jidAlvo]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /REMGOLD:", err)
        }
    }
}