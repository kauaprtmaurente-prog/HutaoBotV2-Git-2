const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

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

function interpretarAposta(texto, saldoAtual) {
    const limpo = String(texto || "")
        .replace(/^\/moeda\b/i, "")
        .trim()
        .toLowerCase()

    if (!limpo) {
        return { erro: true }
    }

    let escolha = null
    if (/\bcara\b/.test(limpo)) escolha = "cara"
    else if (/\bcoroa\b/.test(limpo)) escolha = "coroa"

    const semEscolha = limpo.replace(/\b(cara|coroa)\b/g, "").trim()

    let valor = null
    if (/^(tudo|all|max|todos)$/.test(semEscolha)) {
        valor = saldoAtual
    } else {
        const matchNum = semEscolha.match(/\d+/)
        if (matchNum) {
            valor = parseInt(matchNum[0], 10)
        }
    }

    if (!valor || Number.isNaN(valor) || valor <= 0) {
        return { erro: true }
    }

    if (!escolha) {
        escolha = Math.random() < 0.5 ? "cara" : "coroa"
    }

    return { erro: false, escolha, valor }
}

module.exports = {
    nome: "moeda",
    descricao: "Joga cara ou coroa apostando golds da carteira.",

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

            const agora = Date.now()
            const idsAutor = await obterIdsCandidatos(sock, jid, autor)
            const banco = lerBancoRpg()
            const perfil = resolverPerfilNoBanco(banco, idsAutor, agora)
            const saldoAtual = Number(perfil.golds || 0)

            const aposta = interpretarAposta(textoBruto, saldoAtual)
            if (aposta.erro) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text:
`🪙 *CARA OU COROA (/moeda)*

Escolha *cara* ou *coroa* e informe o valor da carteira:
• \`/moeda cara 100\`
• \`/moeda coroa 250\`
• \`/moeda cara tudo\``,
                    mentions: [autor]
                }, { quoted: msg })
            }

            if (saldoAtual <= 0) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text: `🪙 @${numAutor}, você está sem golds na carteira para apostar! Use \`/trabalhar\` ou \`/minerar\`.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            if (aposta.valor > saldoAtual) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text: `💸 @${numAutor}, você tentou apostar *${aposta.valor} golds*, mas só tem *${saldoAtual}$ Golds* na carteira!`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const resultadoLado = Math.random() < 0.5 ? "cara" : "coroa"
            const ganhou = aposta.escolha === resultadoLado

            await sock.sendMessage(jid, {
                text: `🪙 *Jogando a moeda para o alto...* (@${numAutor} escolheu *${aposta.escolha.toUpperCase()}* valendo *${aposta.valor} golds*)`,
                mentions: [autor]
            }, { quoted: msg })

            if (ganhou) {
                perfil.golds = saldoAtual + aposta.valor
                salvarBancoRpg(banco)

                return sock.sendMessage(jid, {
                    text:
`🎉 *DEU ${resultadoLado.toUpperCase()}!* 🪙

👤 *Jogador:* @${numAutor}
🎯 *Sua escolha:* *${aposta.escolha.toUpperCase()}*
🪙 *Caiu:* *${resultadoLado.toUpperCase()}*

💰 *Lucro:* *+${aposta.valor} golds*
👛 *Carteira atual:* *${perfil.golds}$ Golds*`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            perfil.golds = Math.max(0, saldoAtual - aposta.valor)
            salvarBancoRpg(banco)

            return sock.sendMessage(jid, {
                text:
`💀 *NÃO FOI DESSA VEZ!* 🪙

👤 *Jogador:* @${numAutor}
🎯 *Sua escolha:* *${aposta.escolha.toUpperCase()}*
🪙 *Caiu:* *${resultadoLado.toUpperCase()}*

💸 *Perda:* *-${aposta.valor} golds*
👛 *Carteira atual:* *${perfil.golds}$ Golds*`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /MOEDA:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao jogar a moeda agora."
            }, { quoted: msg })
        }
    }
}