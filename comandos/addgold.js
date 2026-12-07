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

    // Procura número de telefone (10+ dígitos) no argumento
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

function parseOperacaoGold(argsTexto, temAlvoMentionOuReply) {
    const limpo = String(argsTexto || "").trim()
    if (!limpo) return null

    // Se há menção/resposta, remove tokens de @menção
    const semMencoes = limpo.replace(/@\S+/g, "").trim()

    // Exemplos: "-500", "tirar 500", "remover 500", "add 500", "+500", "500"
    let acao = "add"
    let trabalho = semMencoes

    if (/^(-|tirar|remover|retirar)\b/i.test(trabalho)) {
        acao = "remover"
        trabalho = trabalho.replace(/^(-|tirar|remover|retirar)\s*/i, "").trim()
    } else if (/^(\+|add|adicionar|dar)\b/i.test(trabalho)) {
        acao = "add"
        trabalho = trabalho.replace(/^(\+|add|adicionar|dar)\s*/i, "").trim()
    }

    // Se não havia menção/resposta, tira o primeiro token numérico longo (telefone)
    if (!temAlvoMentionOuReply) {
        trabalho = trabalho.replace(/\b\d{10,15}\b/, "").trim()
    }

    const matchNum = trabalho.match(/\d+/)
    if (!matchNum) return null

    const valor = parseInt(matchNum[0], 10)
    if (!Number.isFinite(valor) || valor <= 0) return null

    return { acao, valor }
}

module.exports = {
    nome: "addgold",
    descricao: "Adiciona ou remove golds da carteira de um jogador (exclusivo para donos do bot).",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const ehDono = await verificarDonoMensagem(sock, msg)

            if (!ehDono) {
                return sock.sendMessage(jid, {
                    text: "⛔ Apenas donos do bot podem usar `/addgold`."
                }, { quoted: msg })
            }

            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const argsTexto = textoBruto.replace(/^\/addgold\s*/i, "").trim()
            const ctx = msg.message?.extendedTextMessage?.contextInfo || {}
            const temAlvoMentionOuReply = Boolean(ctx.mentionedJid?.[0] || ctx.participant)

            const alvo = await resolverAlvoGold(sock, msg, argsTexto)
            const op = parseOperacaoGold(argsTexto, temAlvoMentionOuReply)

            if (!alvo || !op) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   💰 *𝐂𝐎𝐌𝐀𝐍𝐃𝐎 /𝐀𝐃𝐃𝐆𝐎𝐋𝐃* 👑
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Adicionar golds:*
│   \`/addgold @pessoa 1000\`
│   \`/addgold 5551981746562 1000\`
│
├ ✦ *Remover/tirar golds:*
│   \`/addgold @pessoa -500\`
│   \`/addgold @pessoa tirar 500\`
╰━━━•❅•°•❈•°•❅•━━━╯`
                }, { quoted: msg })
            }

            const agora = Date.now()
            const banco = lerBancoRpg()
            const perfil = obterJogador(banco, alvo.chaveRpg, agora)
            perfil.golds = Number(perfil.golds || 0)

            let deltaReal = 0
            if (op.acao === "add") {
                perfil.golds += op.valor
                deltaReal = op.valor
            } else {
                deltaReal = Math.min(perfil.golds, op.valor)
                perfil.golds = Math.max(0, perfil.golds - op.valor)
            }

            salvarBancoRpg(banco)

            const titulo = op.acao === "add"
                ? "💰✨ *GOLDS ADICIONADOS* ✨💰"
                : "💸🛡️ *GOLDS REMOVIDOS* 🛡️💸"

            const sinal = op.acao === "add" ? `+${deltaReal.toLocaleString("pt-BR")}` : `-${deltaReal.toLocaleString("pt-BR")}`

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   ${titulo}
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Jogador:* @${alvo.numero}
├ 🔢 *Alteração:* *${sinal} golds*
├ 👛 *Carteira atual:* *${perfil.golds.toLocaleString("pt-BR")} golds*
├ ⛏️ *Picareta:* *#${perfil.picaretaNumero} ${perfil.picaretaNome.replace(/^\d+\s*-\s*/, "")}*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [alvo.jidAlvo]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ADDGOLD:", err)
        }
    }
}