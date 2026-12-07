const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

const APOSTA_GOLDS = 15

const OPCOES_VALIDAS = {
    pedra: "pedra",
    rock: "pedra",
    papel: "papel",
    paper: "papel",
    tesoura: "tesoura",
    scissors: "tesoura"
}

const EMOJI_ESCOLHA = {
    pedra: "🪨 Pedra",
    papel: "📄 Papel",
    tesoura: "✂️ Tesoura"
}

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

async function obterIdsCandidatos(sock, jid, usuario) {
    let membro = null
    if (jid.endsWith("@g.us")) {
        try {
            const grupo = await obterMetadataGrupoRapido(sock, jid)
            const numUsu = extrairNumero(usuario)

            membro = (grupo?.participants || []).find(p => {
                const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                if (campos.includes(usuario)) return true
                const nums = campos.map(c => extrairNumero(c)).filter(Boolean)
                return Boolean(numUsu && nums.includes(numUsu))
            })
        } catch {}
    }

    return Array.from(
        new Set(
            [
                usuario,
                membro?.id,
                membro?.jid,
                membro?.lid,
                membro?.phoneNumber
            ].filter(Boolean)
        )
    )
}

function resolverPerfilNoBanco(banco, idsCandidatos, agora) {
    const setIds = new Set(idsCandidatos.filter(Boolean))
    const setNums = new Set(idsCandidatos.map(extrairNumero).filter(Boolean))

    let melhorChave = null
    let melhorPerfil = null

    for (const [chave, rawPerfil] of Object.entries(banco)) {
        const numChave = extrairNumero(chave)
        const bateu = setIds.has(chave) || (numChave && setNums.has(numChave))
        if (!bateu) continue

        const normalizado = normalizarPerfil(rawPerfil, agora)
        if (
            !melhorPerfil ||
            normalizado.golds > melhorPerfil.golds ||
            normalizado.nivelPicareta > melhorPerfil.nivelPicareta ||
            normalizado.mineracoes.length > melhorPerfil.mineracoes.length
        ) {
            melhorChave = chave
            melhorPerfil = normalizado
        }
    }

    if (melhorPerfil) {
        banco[melhorChave] = melhorPerfil
        return melhorPerfil
    }

    return obterJogador(banco, idsCandidatos[0], agora)
}

function verificarVencedor(jogador, bot) {
    if (jogador === bot) return "empate"
    if (
        (jogador === "pedra" && bot === "tesoura") ||
        (jogador === "papel" && bot === "pedra") ||
        (jogador === "tesoura" && bot === "papel")
    ) {
        return "vitoria"
    }
    return "derrota"
}

module.exports = {
    nome: "ppt",
    descricao: "Jokenpô rápido contra o bot valendo 15 golds da carteira.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const numAutor = extrairNumero(autor)
            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const argBruto = textoBruto
                .replace(/^\/ppt\b/i, "")
                .trim()
                .toLowerCase()
                .split(/\s+/)[0]

            const escolhaJogador = OPCOES_VALIDAS[argBruto]

            if (!escolhaJogador) {
                return sock.sendMessage(jid, {
                    text:
`✊📄✂️ *JOKENPÔ (/ppt)*

Escolha *pedra*, *papel* ou *tesoura*!
*Exemplo:* \`/ppt pedra\`

💰 *Aposta fixa:* *${APOSTA_GOLDS} golds* da carteira (empate não desconta).`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const agora = Date.now()
            const idsAutor = await obterIdsCandidatos(sock, jid, autor)
            const banco = lerBancoRpg()
            const perfil = resolverPerfilNoBanco(banco, idsAutor, agora)
            perfil.golds = Number(perfil.golds || 0)

            if (perfil.golds < APOSTA_GOLDS) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text: `🪙 @${numAutor}, você precisa de pelo menos *${APOSTA_GOLDS} golds* na carteira para jogar \`/ppt\`! (Saldo atual: *${perfil.golds}$ Golds*)`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const opcoes = ["pedra", "papel", "tesoura"]
            const escolhaBot = opcoes[Math.floor(Math.random() * opcoes.length)]
            const resultado = verificarVencedor(escolhaJogador, escolhaBot)

            if (resultado === "vitoria") {
                perfil.golds += APOSTA_GOLDS
                salvarBancoRpg(banco)

                return sock.sendMessage(jid, {
                    text:
`🎉 *VOCÊ VENCEU!* ✊📄✂️

👤 *Jogador:* @${numAutor}
👉 *Você:* ${EMOJI_ESCOLHA[escolhaJogador]}
🤖 *Hu Tao:* ${EMOJI_ESCOLHA[escolhaBot]}

💰 *Ganho:* *+${APOSTA_GOLDS} golds*
👛 *Carteira atual:* *${perfil.golds}$ Golds*`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            if (resultado === "derrota") {
                perfil.golds = Math.max(0, perfil.golds - APOSTA_GOLDS)
                salvarBancoRpg(banco)

                return sock.sendMessage(jid, {
                    text:
`💀 *A HU TAO LEVOU ESSA!* ✊📄✂️

👤 *Jogador:* @${numAutor}
👉 *Você:* ${EMOJI_ESCOLHA[escolhaJogador]}
🤖 *Hu Tao:* ${EMOJI_ESCOLHA[escolhaBot]}

💸 *Perda:* *-${APOSTA_GOLDS} golds*
👛 *Carteira atual:* *${perfil.golds}$ Golds*`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            salvarBancoRpg(banco)
            return sock.sendMessage(jid, {
                text:
`🤝 *EMPATOU!* ✊📄✂️

👤 *Jogador:* @${numAutor}
👉 *Você:* ${EMOJI_ESCOLHA[escolhaJogador]}
🤖 *Hu Tao:* ${EMOJI_ESCOLHA[escolhaBot]}

🪙 Ninguém perdeu ou ganhou golds (*${perfil.golds}$ Golds* na carteira).`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /PPT:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao jogar o Jokenpô agora."
            }, { quoted: msg })
        }
    }
}