const fs = require("fs")
const path = require("path")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

const ARQUIVO_COOLDOWN = path.resolve(__dirname, "..", "database", "cooldown_roubar.json")

// Tempo de espera em milissegundos
const COOLDOWN_NORMAL_MS = 3 * 60 * 60 * 1000 // 3 horas
const COOLDOWN_FALHA_MS = 6 * 60 * 60 * 1000  // 6 horas (maior quando é pego no flagra)

// Chances e percentuais do roubo
const CHANCE_SUCESSO = 0.40 // 40% de chance de sucesso
const PCT_MIN = 0.10        // 10% da carteira da vítima
const PCT_MAX = 0.25        // 25% da carteira da vítima
const MULTA_MIN_PCT = 0.10  // multa mínima de 10% do saldo do ladrão (com piso de 15 golds)
const MULTA_MAX_PCT = 0.20  // multa máxima de 20% do saldo do ladrão

function carregarJson(caminho, padrao) {
    try {
        if (!fs.existsSync(caminho)) return padrao
        const raw = fs.readFileSync(caminho, "utf8")
        return raw.trim() === "" ? padrao : JSON.parse(raw)
    } catch {
        return padrao
    }
}

function salvarJson(caminho, dados) {
    try {
        const dir = path.dirname(caminho)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(caminho, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR JSON (/roubar):", err.message)
    }
}

function formatarTempo(ms) {
    const totalSeg = Math.max(1, Math.ceil(ms / 1000))
    const horas = Math.floor(totalSeg / 3600)
    const minutos = Math.floor((totalSeg % 3600) / 60)
    const segundos = totalSeg % 60

    if (horas > 0 && minutos > 0) return `${horas}h ${minutos}min`
    if (horas > 0) return `${horas}h`
    if (minutos > 0) return `${minutos}min ${segundos}s`
    return `${segundos}s`
}

function escolher(lista) {
    return lista[Math.floor(Math.random() * lista.length)]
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
        return { chave: melhorChave, perfil: melhorPerfil }
    }

    const fallback = obterJogador(banco, idsCandidatos[0], agora)
    const chaveUsada = idsCandidatos[0]
    return { chave: chaveUsada, perfil: fallback }
}

function cenaSucesso(ladraoNum, vitimaNum, valor, pctTexto) {
    return escolher([
        `🕵️‍♂️ *Mão leve!* @${ladraoNum} se aproximou sorrateiro enquanto @${vitimaNum} vacilava no grupo e limpou *${pctTexto}* da carteira (*+${valor} golds*)!`,
        `🎭 *Golpe de mestre!* @${ladraoNum} puxou conversa fiada, trocou de assunto na hora certa e sumiu com *${valor} golds* (*${pctTexto}*) de @${vitimaNum}!`,
        `🌑 *Nas sombras!* @${ladraoNum} aproveitou a distração de @${vitimaNum}, pegou *${pctTexto}* dos golds (*+${valor} golds*) e escapou sem deixar rastro!`
    ])
}

function cenaFalha(ladraoNum, vitimaNum, multa, pagoVitima) {
    return escolher([
        `🚨 *PEGO NO FLAGRA!* @${ladraoNum} tentou meter a mão no bolso de @${vitimaNum}, mas o barulho das moedas denunciou tudo! Teve que pagar *${multa} golds* de multa (*${pagoVitima} golds* foram direto para @${vitimaNum})!`,
        `🚔 *DEU RUIM!* @${vitimaNum} virou na hora e segurou o pulso de @${ladraoNum} no meio da tentativa! Multa de *${multa} golds* aplicada (*+${pagoVitima} golds* para @${vitimaNum}) e o cooldown subiu!`,
        `👀 *OLHO VIVO!* @${ladraoNum} achou que ia passar batido, mas @${vitimaNum} percebeu o movimento! Pagou *${multa} golds* de multa (*+${pagoVitima} golds* direto pra vítima) e ficou marcado!`
    ])
}

module.exports = {
    nome: "roubar",
    descricao: "Tenta roubar uma porcentagem dos golds da carteira de outro membro com risco de multa e cooldown.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const numAutor = extrairNumero(autor)

            const contextInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const alvo =
                contextInfo.mentionedJid?.[0] ||
                contextInfo.participant ||
                null

            if (!alvo) {
                return sock.sendMessage(jid, {
                    text:
`🕵️ *COMANDO /ROUBAR*

Marque alguém ou responda à mensagem de um membro para tentar bater a carteira!
*Exemplo:* \`/roubar @usuario\`

• *Chance de sucesso:* 40% (leva de 10% a 25% dos golds da vítima)
• *Falha:* paga multa em golds direto para a vítima e pega um cooldown maior!`
                }, { quoted: msg })
            }

            const numAlvo = extrairNumero(alvo)

            if (!numAlvo || numAlvo === numAutor) {
                return sock.sendMessage(jid, {
                    text: `🙄 Tentar roubar a si mesmo não dá, @${numAutor}! Marca outro membro do grupo.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const botJid = sock.user?.id || ""
            if (numAlvo === extrairNumero(botJid)) {
                return sock.sendMessage(jid, {
                    text: `👻 A Hu Tao guarda os golds no túmulo! Você não consegue roubar o bot, @${numAutor}.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            // Verifica cooldown persistente
            const cooldowns = carregarJson(ARQUIVO_COOLDOWN, {})
            const agora = Date.now()
            const fimCooldown = Number(cooldowns[numAutor] || 0)

            if (fimCooldown > agora) {
                const restante = formatarTempo(fimCooldown - agora)
                return sock.sendMessage(jid, {
                    text: `⏳ Calma aí, @${numAutor}! Você ainda está em cooldown do \`/roubar\`.\nTente novamente em *${restante}*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const idsAutor = await obterIdsCandidatos(sock, jid, autor)
            const idsAlvo = await obterIdsCandidatos(sock, jid, alvo)

            const banco = lerBancoRpg()
            const refLadrao = resolverPerfilNoBanco(banco, idsAutor, agora)
            const refVitima = resolverPerfilNoBanco(banco, idsAlvo, agora)

            const perfilLadrao = refLadrao.perfil
            const perfilVitima = refVitima.perfil

            if ((perfilVitima.golds || 0) <= 0) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text: `🪙 @${numAlvo} está com a carteira zerada! Nem vale a pena sujar as mãos agora.`,
                    mentions: [alvo]
                }, { quoted: msg })
            }

            // Se a vítima tiver escudo ativo, consome o escudo e bloqueia o roubo
            if (perfilVitima.escudo) {
                perfilVitima.escudo = false
                salvarBancoRpg(banco)

                cooldowns[numAutor] = agora + COOLDOWN_NORMAL_MS
                salvarJson(ARQUIVO_COOLDOWN, cooldowns)

                return sock.sendMessage(jid, {
                    text:
`🛡️ *ROUBO BLOQUEADO!* @${numAlvo} estava protegido por um *Escudo* que absorveu o golpe de @${numAutor}!
• O escudo de @${numAlvo} foi gasto na defesa.
• *Próximo roubo em:* *${formatarTempo(COOLDOWN_NORMAL_MS)}*`,
                    mentions: [autor, alvo]
                }, { quoted: msg })
            }

            await sock.sendMessage(jid, {
                text: `🕵️ *Tentando bater a carteira de* @${numAlvo}...`,
                mentions: [alvo]
            }, { quoted: msg })

            const deuCerto = Math.random() < CHANCE_SUCESSO

            if (deuCerto) {
                const pctSorteado = PCT_MIN + Math.random() * (PCT_MAX - PCT_MIN)
                const pctExibido = `${Math.round(pctSorteado * 100)}%`
                const goldsVitimaAtual = Number(perfilVitima.golds || 0)
                const valorRoubado = Math.max(
                    1,
                    Math.min(goldsVitimaAtual, Math.floor(goldsVitimaAtual * pctSorteado))
                )

                perfilVitima.golds = goldsVitimaAtual - valorRoubado
                perfilLadrao.golds = Number(perfilLadrao.golds || 0) + valorRoubado
                salvarBancoRpg(banco)

                cooldowns[numAutor] = agora + COOLDOWN_NORMAL_MS
                salvarJson(ARQUIVO_COOLDOWN, cooldowns)

                const textoFinal =
`${cenaSucesso(numAutor, numAlvo, valorRoubado, pctExibido)}

💰 *Roubado:* *+${valorRoubado} golds* (${pctExibido} da carteira)
👛 *Carteira de* @${numAutor}: *${perfilLadrao.golds}$ Golds*
🛡️ *Carteira de* @${numAlvo}: *${perfilVitima.golds}$ Golds*
⏳ *Próximo roubo em:* *${formatarTempo(COOLDOWN_NORMAL_MS)}*`

                await sock.sendMessage(jid, {
                    text: textoFinal,
                    mentions: [autor, alvo]
                }, { quoted: msg })
                return
            }

            // Falha: multa para a vítima + cooldown maior
            const goldsLadraoAtual = Number(perfilLadrao.golds || 0)
            const pctMulta = MULTA_MIN_PCT + Math.random() * (MULTA_MAX_PCT - MULTA_MIN_PCT)
            const multaCalculada = Math.max(15, Math.floor(goldsLadraoAtual * pctMulta))
            const multaFinal = Math.min(goldsLadraoAtual, multaCalculada)

            if (multaFinal > 0) {
                perfilLadrao.golds = goldsLadraoAtual - multaFinal
                perfilVitima.golds = Number(perfilVitima.golds || 0) + multaFinal
            }
            salvarBancoRpg(banco)

            cooldowns[numAutor] = agora + COOLDOWN_FALHA_MS
            salvarJson(ARQUIVO_COOLDOWN, cooldowns)

            const textoFalha =
`${cenaFalha(numAutor, numAlvo, multaFinal, multaFinal)}

💸 *Multa paga:* *-${multaFinal} golds* (foi direto para @${numAlvo})
👛 *Carteira de* @${numAutor}: *${perfilLadrao.golds}$ Golds*
🎁 *Carteira de* @${numAlvo}: *${perfilVitima.golds}$ Golds*
⛔ *Cooldown penalizado:* *${formatarTempo(COOLDOWN_FALHA_MS)}*`

            await sock.sendMessage(jid, {
                text: textoFalha,
                mentions: [autor, alvo]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ROUBAR:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Ocorreu um erro ao tentar executar o `/roubar`."
            }, { quoted: msg })
        }
    }
}