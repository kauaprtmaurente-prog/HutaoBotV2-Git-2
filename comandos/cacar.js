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

const ARQUIVO_CACA = path.resolve(__dirname, "..", "database", "cooldown_cacar.json")
const PASTA_MIDIA = "./midia"
const LIMITE_POR_HORA = 5

const AREAS_CACA = [
    "Floresta Sombria da Hu Tao",
    "Campos da Névoa Cinzenta",
    "Ruínas Antigas do Vale",
    "Bosque dos Espíritos",
    "Montanha Pedra-Bruta"
]

const PRESAS = [
    { item: "Javali do Mato", emoji: "🐗", min: 35, max: 70 },
    { item: "Cervo das Sombras", emoji: "🦌", min: 50, max: 90 },
    { item: "Corvo Mensageiro", emoji: "🦅", min: 30, max: 60 },
    { item: "Urso das Cavernas", emoji: "🐻", min: 75, max: 125 },
    { item: "Fera Fantasma Rara", emoji: "👻", min: 100, max: 160 },
    { item: "Esquilo Astuto", emoji: "🐿️", min: 15, max: 35 }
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
        console.log("ERRO AO SALVAR COOLDOWN CACAR:", err.message)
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

function pegarImagemCacarAleatoria() {
    if (!fs.existsSync(PASTA_MIDIA)) {
        fs.mkdirSync(PASTA_MIDIA, { recursive: true })
        return null
    }

    const arquivos = fs
        .readdirSync(PASTA_MIDIA)
        .filter(nome => {
            const min = nome.toLowerCase().trim()
            return (
                (min.startsWith("cacar") || min.startsWith("caçar")) &&
                /\.(jpe?g|png|webp)$/i.test(min)
            )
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
    nome: "cacar",
    descricao: "Sai para caçar na floresta e ganha golds com as capturas.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const numAutor = extrairNumero(autor)
            if (!numAutor) return

            await sock.sendMessage(jid, {
                react: { text: "🏹", key: msg.key }
            })

            const agora = Date.now()
            const historico = carregarJson(ARQUIVO_CACA, {})
            const tentativas = (Array.isArray(historico[numAutor]) ? historico[numAutor] : [])
                .filter(ts => agora - Number(ts) < UMA_HORA_MS)

            if (tentativas.length >= LIMITE_POR_HORA) {
                const maisAntiga = Math.min(...tentativas)
                const espera = UMA_HORA_MS - (agora - maisAntiga)
                historico[numAutor] = tentativas
                salvarJson(ARQUIVO_CACA, historico)

                return sock.sendMessage(jid, {
                    text:
`🏹 *CAÇADA*

- @${numAutor}, a floresta ficou silenciosa! Você usou suas *${LIMITE_POR_HORA} tentativas* da hora.
- Volte em *${formatarRestante(espera)}* para caçar novamente.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const presa = PRESAS[Math.floor(Math.random() * PRESAS.length)]
            const area = AREAS_CACA[Math.floor(Math.random() * AREAS_CACA.length)]
            const goldBase = Math.floor(Math.random() * (presa.max - presa.min + 1)) + presa.min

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
            salvarJson(ARQUIVO_CACA, historico)

            const restantes = LIMITE_POR_HORA - tentativas.length
            const specPet = pet ? CATALOGO_PETS[pet.especie] : null
            const linhaPet = pet && specPet
                ? `\n- *Pet (${pet.apelido} Lv.${pet.level}):* +${bonusGold} golds (+${bonusPct}%)`
                : ""

            const legenda =
`🏹 *CAÇADA*

- @${numAutor} caçou *${presa.emoji} ${presa.item}* e lucrou *+${totalGold} golds*!${linhaPet}
- *Área:* ${area}
- *Saldo atual:* *${perfil.golds} golds*
- *Chances restantes nesta hora:* *${restantes}/${LIMITE_POR_HORA}*`

            const imagem = pegarImagemCacarAleatoria()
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
            console.log("ERRO NO COMANDO /CACAR:", err)
        }
    }
}