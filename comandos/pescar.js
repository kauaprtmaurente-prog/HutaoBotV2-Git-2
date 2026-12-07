const fs = require("fs")
const path = require("path")
const {
    UMA_HORA_MS,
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

const ARQUIVO_PESCA = path.resolve(__dirname, "..", "database", "cooldown_pescar.json")
const PASTA_MIDIA = "./midia"
const LIMITE_POR_HORA = 5

const LOCAIS_PESCA = [
    "Lago da Névoa Espectral",
    "Rio das Almas Calmas",
    "Cais Velho da Funerária",
    "Lagoa Dourada do Vale",
    "Maré Baixa do Crepúsculo"
]

const CAPTURAS = [
    { item: "Tilápia Comum", emoji: "🐟", min: 25, max: 55 },
    { item: "Carpa Prateada", emoji: "🐠", min: 40, max: 75 },
    { item: "Polvo Curioso", emoji: "🐙", min: 55, max: 95 },
    { item: "Camarão Gigante", emoji: "🦐", min: 50, max: 85 },
    { item: "Peixe-Dragão Raro", emoji: "🐉", min: 90, max: 145 },
    { item: "Bota Velha Furada", emoji: "🥾", min: 10, max: 25 }
]

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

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
        console.log("ERRO AO SALVAR COOLDOWN PESCAR:", err.message)
    }
}

function formatarRestante(ms) {
    const totalSeg = Math.max(1, Math.ceil(ms / 1000))
    const min = Math.floor(totalSeg / 60)
    const seg = totalSeg % 60
    if (min > 0 && seg > 0) return `${min}m e ${seg}s`
    if (min > 0) return `${min} minuto(s)`
    return `${seg} segundo(s)`
}

function pegarImagemPescarAleatoria() {
    if (!fs.existsSync(PASTA_MIDIA)) {
        fs.mkdirSync(PASTA_MIDIA, { recursive: true })
        return null
    }

    const arquivos = fs
        .readdirSync(PASTA_MIDIA)
        .filter(nome => {
            const min = nome.toLowerCase().trim()
            return min.startsWith("pescar") && /\.(jpe?g|png|webp)$/i.test(min)
        })

    if (arquivos.length === 0) return null

    const escolhido = arquivos[Math.floor(Math.random() * arquivos.length)]
    return fs.readFileSync(path.join(PASTA_MIDIA, escolhido))
}

async function obterIdsCandidatos(sock, jid, usuario) {
    let membro = null
    if (jid && String(jid).endsWith("@g.us")) {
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
            normalizado.nivelPicareta > melhorPerfil.nivelPicareta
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
    nome: "pescar",
    descricao: "Pesca peixes e itens no lago para ganhar golds.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const numAutor = extrairNumero(autor)
            if (!numAutor) return

            await sock.sendMessage(jid, {
                react: { text: "🎣", key: msg.key }
            })

            const agora = Date.now()
            const historico = carregarJson(ARQUIVO_PESCA, {})
            const tentativas = (Array.isArray(historico[numAutor]) ? historico[numAutor] : [])
                .filter(ts => agora - Number(ts) < UMA_HORA_MS)

            if (tentativas.length >= LIMITE_POR_HORA) {
                const maisAntiga = Math.min(...tentativas)
                const espera = UMA_HORA_MS - (agora - maisAntiga)
                historico[numAutor] = tentativas
                salvarJson(ARQUIVO_PESCA, historico)

                return sock.sendMessage(jid, {
                    text:
`🎣 *PESCARIA*

- @${numAutor}, os peixes já fugiram! Você usou suas *${LIMITE_POR_HORA} tentativas* da hora.
- Volte em *${formatarRestante(espera)}* para pescar novamente.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const captura = CAPTURAS[Math.floor(Math.random() * CAPTURAS.length)]
            const local = LOCAIS_PESCA[Math.floor(Math.random() * LOCAIS_PESCA.length)]
            const goldBase = Math.floor(Math.random() * (captura.max - captura.min + 1)) + captura.min

            const pet = obterPetUsuario(numAutor, true)
            const bonusPct = pet ? Math.max(5, Math.round(calcularBonusTrabalhoPct(pet) / 2)) : 0
            const bonusGold = pet ? Math.round(goldBase * (bonusPct / 100)) : 0
            const totalGold = goldBase + bonusGold

            const idsAutor = await obterIdsCandidatos(sock, jid, autor)
            const banco = lerBancoRpg()
            const perfil = resolverPerfilNoBanco(banco, idsAutor, agora)
            perfil.golds = Number(perfil.golds || 0) + totalGold
            salvarBancoRpg(banco)

            tentativas.push(agora)
            historico[numAutor] = tentativas
            salvarJson(ARQUIVO_PESCA, historico)

            const restantes = LIMITE_POR_HORA - tentativas.length
            const specPet = pet ? CATALOGO_PETS[pet.especie] : null
            const linhaPet = pet && specPet
                ? `\n- *Pet (${pet.apelido} Lv.${pet.level}):* +${bonusGold} golds (+${bonusPct}%)`
                : ""

            const legenda =
`🎣 *PESCARIA*

- @${numAutor} pescou *${captura.emoji} ${captura.item}* e vendeu por *+${totalGold} golds*!${linhaPet}
- *Local:* ${local}
- *Saldo atual:* *${perfil.golds} golds*
- *Chances restantes nesta hora:* *${restantes}/${LIMITE_POR_HORA}*`

            const imagem = pegarImagemPescarAleatoria()
            if (imagem) {
                await sock.sendMessage(jid, {
                    image: imagem,
                    caption: legenda,
                    mentions: [autor]
                }, { quoted: msg })
            } else {
                await sock.sendMessage(jid, {
                    text: legenda,
                    mentions: [autor]
                }, { quoted: msg })
            }
        } catch (err) {
            console.log("ERRO NO COMANDO /PESCAR:", err)
        }
    }
}