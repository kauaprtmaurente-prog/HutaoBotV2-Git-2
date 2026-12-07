const {
    extrairNumeroPet,
    obterPetUsuario,
    atualizarPetUsuario
} = require("../database/petHelper")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")

const CUSTO_RENOMEAR_EXTRA = 30
const MAX_CHARS_NOME = 22

function resolverPerfil(banco, usuario, num, agora) {
    for (const [k, v] of Object.entries(banco)) {
        const n = extrairNumeroPet(k)
        if (k === usuario || (num && n === num)) {
            banco[k] = normalizarPerfil(v, agora)
            return banco[k]
        }
    }
    return obterJogador(banco, usuario, agora)
}

module.exports = {
    nome: "nomepet",
    descricao: "Define ou altera o nome do seu pet (1ª troca grátis, depois 30 golds).",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroPet(autor)
            const agora = Date.now()

            const pet = obterPetUsuario(num, true)
            if (!pet) {
                return sock.sendMessage(jid, {
                    text: `🐾 @${num}, você ainda não tem um pet! Adote um com \`/adotarpet\`.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const novoNome = textoBruto.replace(/^\/nomepet\s*/i, "").trim()

            if (!novoNome) {
                return sock.sendMessage(jid, {
                    text:
`🏷️ *MUDAR NOME DO PET*

• *Nome atual:* *${pet.apelido}*
• *Como usar:* \`/nomepet <novo nome>\` (máx. ${MAX_CHARS_NOME} caracteres)
• *Custo:* ${pet.trocasNome === 0 ? "*Grátis* na 1ª troca!" : `*${CUSTO_RENOMEAR_EXTRA} golds*`}`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            if (novoNome.length > MAX_CHARS_NOME) {
                return sock.sendMessage(jid, {
                    text: `✂️ @${num}, o nome do pet pode ter no máximo *${MAX_CHARS_NOME} caracteres*!`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const custo = pet.trocasNome === 0 ? 0 : CUSTO_RENOMEAR_EXTRA
            if (custo > 0) {
                const banco = lerBancoRpg()
                const perfil = resolverPerfil(banco, autor, num, agora)
                perfil.golds = Number(perfil.golds || 0)

                if (perfil.golds < custo) {
                    salvarBancoRpg(banco)
                    return sock.sendMessage(jid, {
                        text: `💰 @${num}, trocar o nome novamente custa *${custo} golds* (saldo atual: *${perfil.golds}$ Golds*).`,
                        mentions: [autor]
                    }, { quoted: msg })
                }

                perfil.golds -= custo
                salvarBancoRpg(banco)
            }

            const nomeAntigo = pet.apelido
            const res = atualizarPetUsuario(num, (p) => {
                p.apelido = novoNome
                p.trocasNome = Number(p.trocasNome || 0) + 1
                p.felicidade = Math.min(100, Number(p.felicidade || 80) + 5)
                return p
            })

            await sock.sendMessage(jid, {
                text:
`🏷️✨ *NOME DO PET ATUALIZADO!* ✨🏷️

@${num} renomeou *${nomeAntigo}* para *${res.pet.apelido}*!
${custo > 0 ? `• *Custo:* -${custo} golds` : "• *Custo:* Grátis (1ª vez)"}
• *Felicidade:* ${res.pet.felicidade}%`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /NOMEPET:", err)
        }
    }
}