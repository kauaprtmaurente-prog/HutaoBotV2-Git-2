const {
    extrairNumero,
    obterConjuge,
    obterParceiroNamoro,
    obterPaisDoFilho,
    criarPedidoPendente
} = require("../database/relacionamentoHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

async function resolverMembroGrupo(sock, jid, alvoRaw) {
    const idsExtras = []
    let jidResolvido = alvoRaw
    if (jid && String(jid).endsWith("@g.us")) {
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
    }
    return { jidResolvido, idsExtras }
}

module.exports = {
    nome: "adotar",
    descricao: "Adota um membro do grupo como filho(a) mediante aceite com 'sim'.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const numAutor = extrairNumero(autor)

            const ctx =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const alvoRaw = ctx.mentionedJid?.[0] || ctx.participant || null

            if (!alvoRaw) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   👶 *𝐀𝐃𝐎𝐂̧𝐀̃𝐎 𝐍𝐎 𝐆𝐑𝐔𝐏𝐎* 🍼
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ Marque ou responda quem você quer adotar!
├ ✦ *Exemplo:* \`/adotar @pessoa\`
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const { jidResolvido, idsExtras } = await resolverMembroGrupo(sock, jid, alvoRaw)
            const numFilho = extrairNumero(jidResolvido)

            if (!numFilho || numFilho === numAutor) {
                return sock.sendMessage(jid, {
                    text: `😅 @${numAutor}, você não pode adotar a si mesmo!`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const conjuge = obterConjuge(numAutor)
            const parceiro = obterParceiroNamoro(numAutor)
            const segundoResponsavel = conjuge || parceiro || null

            if (segundoResponsavel && numFilho === segundoResponsavel) {
                return sock.sendMessage(jid, {
                    text: `😳 @${numAutor}, você não pode adotar o próprio par!`,
                    mentions: [autor, jidResolvido]
                }, { quoted: msg })
            }

            const paisAtuais = obterPaisDoFilho(numFilho)
            if (paisAtuais.length > 0) {
                return sock.sendMessage(jid, {
                    text: `🏠 @${numFilho} já foi adotado(a) e já tem família no grupo!`,
                    mentions: [autor, jidResolvido]
                }, { quoted: msg })
            }

            criarPedidoPendente("adocao", jid, autor, jidResolvido, idsExtras, {
                segundoResponsavel
            })

            const mencoes = [autor, jidResolvido]
            if (segundoResponsavel) {
                mencoes.push(`${segundoResponsavel}@s.whatsapp.net`)
            }

            const linhaFamilia = segundoResponsavel
                ? `├ 👨‍👩‍👧 *Pais:* @${numAutor} e *@${segundoResponsavel}*`
                : `├ 👤 *Responsável:* @${numAutor}`

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   👶🍼 *𝐏𝐄𝐃𝐈𝐃𝐎 𝐃𝐄 𝐀𝐃𝐎𝐂̧𝐀̃𝐎* 🍼👶
╰━━━•❅•°•❈•°•❅•━━━╯
│
${linhaFamilia}
├ 👶 *Futuro(a) filho(a):* @${numFilho}
│
├ 💬 @${numFilho}, você aceita ser adotado(a)?
├ ✦ Responda *sim* (citando esta msg) ou *não*
├ ⏳ *Tempo:* *60 segundos*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: Array.from(new Set(mencoes.filter(Boolean)))
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ADOTAR:", err)
        }
    }
}