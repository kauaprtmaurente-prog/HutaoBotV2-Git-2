const {
    extrairNumero,
    obterParceiroNamoro,
    obterConjuge,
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
    nome: "namorar",
    descricao: "Pede alguém em namoro no grupo (obrigatório antes de casar).",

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
                    text: `💘 @${numAutor}, marque alguém ou responda a mensagem de quem você quer namorar!\n*Exemplo:* \`/namorar @pessoa\``,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const { jidResolvido, idsExtras } = await resolverMembroGrupo(sock, jid, alvoRaw)
            const numAlvo = extrairNumero(jidResolvido)

            if (!numAlvo || numAlvo === numAutor) {
                return sock.sendMessage(jid, {
                    text: `😅 @${numAutor}, você não pode namorar consigo mesmo!`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const parceiroAtual = obterParceiroNamoro(numAutor)
            if (parceiroAtual) {
                return sock.sendMessage(jid, {
                    text: `💔 @${numAutor}, você já está namorando com *@${parceiroAtual}*! Use \`/terminar\` primeiro.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const parceiroAlvo = obterParceiroNamoro(numAlvo)
            if (parceiroAlvo) {
                return sock.sendMessage(jid, {
                    text: `🚫 @${numAlvo} já está namorando com *@${parceiroAlvo}*!`,
                    mentions: [autor, jidResolvido]
                }, { quoted: msg })
            }

            if (obterConjuge(numAutor) || obterConjuge(numAlvo)) {
                return sock.sendMessage(jid, {
                    text: `💍 Um de vocês já é casado(a)!`,
                    mentions: [autor, jidResolvido]
                }, { quoted: msg })
            }

            criarPedidoPendente("namoro", jid, autor, jidResolvido, idsExtras)

            await sock.sendMessage(jid, {
                text:
`💘✨ *PEDIDO DE NAMORO NO GRUPO!* ✨💘

@${numAutor} pediu @${numAlvo} em namoro!
Após aceitar, vocês poderão oficializar o casamento com \`/casar\`.

@${numAlvo}, você aceita namorar?
Responda *sim* (mencionando esta mensagem) ou *não* (60 segundos).`,
                mentions: Array.from(new Set([autor, jidResolvido]))
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /NAMORAR:", err)
        }
    }
}