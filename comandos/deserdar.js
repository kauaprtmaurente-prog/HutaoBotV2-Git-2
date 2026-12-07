const {
    extrairNumero,
    obterPaisDoFilho,
    removerFilho
} = require("../database/relacionamentoHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

async function resolverMembroGrupo(sock, jid, alvoRaw) {
    if (!jid || !String(jid).endsWith("@g.us")) return alvoRaw
    try {
        const grupo = await obterMetadataGrupoRapido(sock, jid)
        const numAlvo = extrairNumero(alvoRaw)
        const membro = (grupo?.participants || []).find(p => {
            const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
            if (campos.includes(alvoRaw)) return true
            const nums = campos.map(c => extrairNumero(c)).filter(Boolean)
            return Boolean(numAlvo && nums.includes(numAlvo))
        })
        return membro?.jid || membro?.id || alvoRaw
    } catch {
        return alvoRaw
    }
}

module.exports = {
    nome: "deserdar",
    descricao: "Deserda um filho(a) adotado no grupo com mensagem engraçada.",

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
                    text: `📜 @${numAutor}, marque ou responda o(a) filho(a) que você quer deserdar!\n*Exemplo:* \`/deserdar @filho\``,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const alvo = await resolverMembroGrupo(sock, jid, alvoRaw)
            const numFilho = extrairNumero(alvo)

            if (!numFilho || numFilho === numAutor) {
                return sock.sendMessage(jid, {
                    text: `😂 @${numAutor}, você não pode deserdar a si mesmo!`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const pais = obterPaisDoFilho(numFilho)
            if (!pais.includes(numAutor)) {
                return sock.sendMessage(jid, {
                    text: `🚫 @${numAutor}, você não consta como responsável de @${numFilho} para deserdar!`,
                    mentions: [autor, alvo]
                }, { quoted: msg })
            }

            removerFilho(numFilho)

            const frases = [
                `📜🔥 *DESERDADO(A) COM SUCESSO!* @${numAutor} riscou @${numFilho} do testamento e trocou a senha do Wi-Fi da casa!`,
                `🧳💔 *FORA DE CASA!* @${numAutor} colocou a mala de @${numFilho} na calçada e disse: *"Agora o boleto é seu!"*`,
                `⚖️😂 *CARTA DE DESERDAÇÃO ASSINADA!* @${numAutor} encerrou a mesada de @${numFilho} — zero golds, zero moral e zero sobremesa!`
            ]
            const escolhida = frases[Math.floor(Math.random() * frases.length)]

            await sock.sendMessage(jid, {
                text: escolhida,
                mentions: Array.from(new Set([autor, alvo].filter(Boolean)))
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /DESERDAR:", err)
        }
    }
}