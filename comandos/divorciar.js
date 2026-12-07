const {
    extrairNumero,
    divorciarUsuario
} = require("../database/casamentoHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

async function obterCandidatosAutor(sock, jid, autor) {
    const candidatos = [autor]
    if (jid && String(jid).endsWith("@g.us")) {
        try {
            const grupo = await obterMetadataGrupoRapido(sock, jid)
            const numAutor = extrairNumero(autor)
            const membro = (grupo?.participants || []).find(p => {
                const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                if (campos.includes(autor)) return true
                const nums = campos.map(c => extrairNumero(c)).filter(Boolean)
                return Boolean(numAutor && nums.includes(numAutor))
            })
            if (membro) {
                candidatos.push(membro.id, membro.jid, membro.lid, membro.phoneNumber)
            }
        } catch {}
    }
    return Array.from(new Set(candidatos.filter(Boolean)))
}

module.exports = {
    nome: "divorciar",
    descricao: "Encerra o casamento atual no bot.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const candidatos = await obterCandidatosAutor(sock, jid, autor)
            const numAutor = extrairNumero(autor)

            let resultado = { divorciou: false, exConjuge: null }
            for (const idBusca of candidatos) {
                const res = divorciarUsuario(idBusca)
                if (res.divorciou) {
                    resultado = res
                    break
                }
            }

            if (!resultado.divorciou) {
                return sock.sendMessage(jid, {
                    text: `🤷‍♂️ @${numAutor}, você não está casado(a) com ninguém no momento.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const mencoes = [autor]
            const linhaEx = resultado.exConjuge
                ? `\n💔 O casamento entre @${numAutor} e *@${resultado.exConjuge}* chegou ao fim.`
                : `\n💔 Seu casamento foi encerrado.`

            await sock.sendMessage(jid, {
                text:
`⚖️ *DIVÓRCIO CONCLUÍDO!*${linhaEx}
Agora ambos estão livres na pista novamente.`,
                mentions: mencoes
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /DIVORCIAR:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao processar o divórcio agora."
            }, { quoted: msg })
        }
    }
}