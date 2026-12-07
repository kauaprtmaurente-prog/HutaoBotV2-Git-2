const fs = require("fs")
const path = require("path")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")
const {
    CATALOGO_PETS,
    obterPetUsuario,
    calcularBonusTrabalhoPct
} = require("../database/petHelper")

const ARQUIVO_COOLDOWN = path.resolve(__dirname, "..", "database", "cooldown_trabalhar.json")

// Tempo entre um bico e outro (ex.: 20 minutos)
const COOLDOWN_TRABALHO_MS = 20 * 60 * 1000

// Faixa de ganho por bico
const GANHO_MIN = 25
const GANHO_MAX = 85

const BICOS = [
    {
        descricao: "lavou louça no bar do grupo",
        extraTexto: "A pia tava uma montanha, mas saiu tudo brilhando."
    },
    {
        descricao: "ajudou a carregar saco de cimento na obra",
        extraTexto: "As costas pediram arrego, mas o pagamento saiu na hora."
    },
    {
        descricao: "fez entrega de marmita correndo no sol",
        extraTexto: "Nenhuma marmita virou e ainda sobrou um trocadinho."
    },
    {
        descricao: "varreu o pátio e organizou o estoque",
        extraTexto: "Deixou tudo nos trinques sem quebrar nada."
    },
    {
        descricao: "ajudou a descarregar caixa no mercado",
        extraTexto: "Braço cansado, mas a carteira agradeceu."
    },
    {
        descricao: "cuidou do caixa no expediente da tarde",
        extraTexto: "Fechou a conta certinho no fim do turno."
    },
    {
        descricao: "lavou o carro da galera no quintal",
        extraTexto: "Deixou brilhando no capricho."
    },
    {
        descricao: "fez frete rápido de carrinho de mão",
        extraTexto: "Foi e voltou várias vezes sem reclamar."
    }
]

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
        console.log("ERRO AO SALVAR JSON (/trabalhar):", err.message)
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

module.exports = {
    nome: "trabalhar",
    descricao: "Faz um bico rápido sem precisar de picareta e ganha uma quantia leve de golds (com bônus de pet).",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const numAutor = extrairNumero(autor)
            const cooldowns = carregarJson(ARQUIVO_COOLDOWN, {})
            const agora = Date.now()
            const fimCooldown = Number(cooldowns[numAutor] || 0)

            if (fimCooldown > agora) {
                const restante = formatarTempo(fimCooldown - agora)
                return sock.sendMessage(jid, {
                    text: `💼 Calma aí, @${numAutor}! Você acabou de fazer um bico.\nDescansa um pouco e volte em *${restante}*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const idsAutor = await obterIdsCandidatos(sock, jid, autor)
            const banco = lerBancoRpg()
            const perfil = resolverPerfilNoBanco(banco, idsAutor, agora)

            const bicoSorteado = BICOS[Math.floor(Math.random() * BICOS.length)]
            const ganhoBase = Math.floor(Math.random() * (GANHO_MAX - GANHO_MIN + 1)) + GANHO_MIN

            const petAutor = obterPetUsuario(numAutor)
            const bonusPct = calcularBonusTrabalhoPct(petAutor)
            const bonusGold = petAutor ? Math.round(ganhoBase * (bonusPct / 100)) : 0
            const ganhoTotal = ganhoBase + bonusGold

            perfil.golds = Number(perfil.golds || 0) + ganhoTotal
            salvarBancoRpg(banco)

            cooldowns[numAutor] = agora + COOLDOWN_TRABALHO_MS
            salvarJson(ARQUIVO_COOLDOWN, cooldowns)

            const specPet = petAutor ? CATALOGO_PETS[petAutor.especie] : null
            const linhaPet = petAutor && specPet
                ? `\n${specPet.emoji} *Pet (${petAutor.apelido} Lv.${petAutor.level}):* *+${bonusGold} golds* (*+${bonusPct}%*)`
                : ""

            const legenda =
`💼 *BICO CONCLUÍDO!*

👤 *Trabalhador:* @${numAutor}
🛠️ *Serviço:* ${bicoSorteado.descricao}
💬 _${bicoSorteado.extraTexto}_

🪙 *Pagamento base:* *+${ganhoBase} golds*${linhaPet}
💰 *Total recebido:* *+${ganhoTotal} golds*
👛 *Saldo atual:* *${perfil.golds}$ Golds*
⏳ *Próximo bico em:* *${formatarTempo(COOLDOWN_TRABALHO_MS)}*`

            await sock.sendMessage(jid, {
                text: legenda,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /TRABALHAR:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Não consegui registrar o seu trabalho agora."
            }, { quoted: msg })
        }
    }
}