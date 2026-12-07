const fs = require("fs")
const path = require("path")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

const ARQUIVO_COOLDOWN = path.resolve(__dirname, "..", "database", "cooldown_assaltarbanco.json")

const MIN_JOGADORES = 3
const MAX_JOGADORES = 4
const TEMPO_ESPERA_MS = 60 * 1000      // 1 minuto para juntar a gangue
const COOLDOWN_ASSALTO_MS = 45 * 60 * 1000 // 45 minutos de resfriamento após o assalto
const CHANCE_SUCESSO = 0.50           // 50% de chance de sucesso

const BOLADA_TOTAL_MIN = 450
const BOLADA_TOTAL_MAX = 1100
const TAXA_PERDA_MIN = 30
const TAXA_PERDA_MAX = 90

// Sessões ativas por grupo: jid -> { iniciador, participantes: [], timer, encerrado }
const sessoesAtivas = new Map()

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
        console.log("ERRO AO SALVAR JSON (/assaltarbanco):", err.message)
    }
}

function formatarTempo(ms) {
    const totalSeg = Math.max(1, Math.ceil(ms / 1000))
    const minutos = Math.floor(totalSeg / 60)
    const segundos = totalSeg % 60
    if (minutos > 0 && segundos > 0) return `${minutos}min ${segundos}s`
    if (minutos > 0) return `${minutos}min`
    return `${segundos}s`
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

async function finalizarAssalto(sock, jid, sessao) {
    if (sessao.encerrado) return
    sessao.encerrado = true
    if (sessao.timer) clearTimeout(sessao.timer)
    sessoesAtivas.delete(jid)

    const participantes = sessao.participantes
    const mencoes = participantes.map(p => p.jid)
    const listaTags = participantes.map(p => `@${p.numero}`).join(", ")

    if (participantes.length < MIN_JOGADORES) {
        await sock.sendMessage(jid, {
            text:
`🏦 *ASSALTO CANCELADO!*

Não juntaram pelo menos *${MIN_JOGADORES} membros* em *1 minuto* (entraram *${participantes.length}*).
O cofre reforçou as portas e ninguém perdeu gold.`,
            mentions: mencoes
        })
        return
    }

    const agora = Date.now()
    const cooldowns = carregarJson(ARQUIVO_COOLDOWN, {})
    const banco = lerBancoRpg()

    const perfis = []
    for (const p of participantes) {
        const ids = await obterIdsCandidatos(sock, jid, p.jid)
        const perfil = resolverPerfilNoBanco(banco, ids, agora)
        perfil.golds = Number(perfil.golds || 0)
        perfis.push({ participante: p, perfil })
        cooldowns[p.numero] = agora + COOLDOWN_ASSALTO_MS
    }

    const deuCerto = Math.random() < CHANCE_SUCESSO

    if (deuCerto) {
        const boladaTotal = Math.floor(Math.random() * (BOLADA_TOTAL_MAX - BOLADA_TOTAL_MIN + 1)) + BOLADA_TOTAL_MIN
        const parteCada = Math.max(1, Math.floor(boladaTotal / perfis.length))
        const sobra = boladaTotal - (parteCada * perfis.length)

        const linhasResumo = []
        for (let i = 0; i < perfis.length; i++) {
            const extra = i === 0 ? sobra : 0
            const ganho = parteCada + extra
            perfis[i].perfil.golds += ganho
            linhasResumo.push(`• @${perfis[i].participante.numero}: *+${ganho} golds* (Saldo: *${perfis[i].perfil.golds}$ Golds*)`)
        }

        salvarBancoRpg(banco)
        salvarJson(ARQUIVO_COOLDOWN, cooldowns)

        await sock.sendMessage(jid, {
            text:
`🏦💥 *COFRE ARROMBADO COM SUCESSO!*

A gangue (${listaTags}) invadiu o cofre do bot e fez a limpa!

💰 *Bolada total:* *${boladaTotal} golds*
👥 *Divisão entre ${perfis.length} assaltantes:*
${linhasResumo.join("\n")}

⏳ *Próximo assalto coletivo em:* *${formatarTempo(COOLDOWN_ASSALTO_MS)}*`,
            mentions: mencoes
        })
        return
    }

    // Falha: todos perdem uma taxa
    const taxaBase = Math.floor(Math.random() * (TAXA_PERDA_MAX - TAXA_PERDA_MIN + 1)) + TAXA_PERDA_MIN
    const linhasPerda = []

    for (const item of perfis) {
        const perdaReal = Math.min(item.perfil.golds, taxaBase)
        item.perfil.golds = Math.max(0, item.perfil.golds - perdaReal)
        linhasPerda.push(`• @${item.participante.numero}: *-${perdaReal} golds* (Saldo: *${item.perfil.golds}$ Golds*)`)
    }

    salvarBancoRpg(banco)
    salvarJson(ARQUIVO_COOLDOWN, cooldowns)

    await sock.sendMessage(jid, {
        text:
`🚨🚔 *O ALARME DISPAROU! ASSALTO FRUSTRADO!*

A equipe (${listaTags}) foi cercada antes de abrir o cofre!

💸 *Taxa de fuga / fiança aplicada:*
${linhasPerda.join("\n")}

⛔ *Cooldown da gangue:* *${formatarTempo(COOLDOWN_ASSALTO_MS)}*`,
        mentions: mencoes
    })
}

module.exports = {
    nome: "assaltarbanco",
    descricao: "Assalto coletivo do grupo: junta de 3 a 4 membros em 1 minuto para dividir a bolada ou pagar taxa se falhar.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            if (!jid.endsWith("@g.us")) {
                return sock.sendMessage(jid, {
                    text: "🏦 O `/assaltarbanco` só funciona em grupos!"
                }, { quoted: msg })
            }

            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const numeroAutor = extrairNumero(autor)
            const agora = Date.now()
            const cooldowns = carregarJson(ARQUIVO_COOLDOWN, {})
            const fimCd = Number(cooldowns[numeroAutor] || 0)

            if (fimCd > agora) {
                return sock.sendMessage(jid, {
                    text: `⏳ @${numeroAutor}, você está em cooldown de assalto ao banco. Aguarde *${formatarTempo(fimCd - agora)}*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            let sessao = sessoesAtivas.get(jid)

            if (!sessao) {
                sessao = {
                    iniciador: autor,
                    participantes: [{ jid: autor, numero: numeroAutor }],
                    encerrado: false,
                    timer: null
                }

                sessao.timer = setTimeout(() => {
                    finalizarAssalto(sock, jid, sessao)
                }, TEMPO_ESPERA_MS)

                sessoesAtivas.set(jid, sessao)

                await sock.sendMessage(jid, {
                    text:
`🏦🔥 *ASSALTO AO BANCO INICIADO!*

@${numeroAutor} abriu a convocação para invadir o cofre do bot!
• *Mínimo:* *${MIN_JOGADORES} membros* | *Máximo:* *${MAX_JOGADORES} membros*
• *Tempo limite:* *1 minuto*

Digite \`/assaltarbanco\` para entrar na equipe! (1/${MAX_JOGADORES})`,
                    mentions: [autor]
                }, { quoted: msg })
                return
            }

            if (sessao.encerrado) return

            const jaEntrou = sessao.participantes.some(p => p.numero === numeroAutor)
            if (jaEntrou) {
                return sock.sendMessage(jid, {
                    text: `⚠️ @${numeroAutor}, você já está na equipe do assalto! (${sessao.participantes.length}/${MAX_JOGADORES})`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            if (sessao.participantes.length >= MAX_JOGADORES) {
                return sock.sendMessage(jid, {
                    text: `🚫 A equipe do assalto já atingiu o limite máximo de *${MAX_JOGADORES} membros*!`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            sessao.participantes.push({ jid: autor, numero: numeroAutor })
            const qtdAtual = sessao.participantes.length

            await sock.sendMessage(jid, {
                text: `🔫 @${numeroAutor} entrou na equipe do assalto! *(${qtdAtual}/${MAX_JOGADORES})*`,
                mentions: [autor]
            }, { quoted: msg })

            if (qtdAtual >= MAX_JOGADORES) {
                await finalizarAssalto(sock, jid, sessao)
            }
        } catch (err) {
            console.log("ERRO NO COMANDO /ASSALTARBANCO:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao iniciar ou entrar no assalto ao banco."
            }, { quoted: msg })
        }
    }
}