const fs = require("fs")

const ARQUIVO_RPG = "./database/rpg.json"
const LIMITE_MINERAR_HORA = 5
const UMA_HORA_MS = 60 * 60 * 1000

const PICARETAS = [
    {
        numero: 1,
        id: "terra",
        nome: "Picareta de Terra",
        destaque: "🌍 *1. PICARETA DE TERRA*",
        minGold: 5,
        maxGold: 12,
        precoProximo: 80
    },
    {
        numero: 2,
        id: "madeira",
        nome: "Picareta de Madeira",
        destaque: "🪵 *2. PICARETA DE MADEIRA*",
        minGold: 12,
        maxGold: 22,
        precoProximo: 180
    },
    {
        numero: 3,
        id: "pedra",
        nome: "Picareta de Pedra",
        destaque: "🪨 *3. PICARETA DE PEDRA*",
        minGold: 22,
        maxGold: 38,
        precoProximo: 350
    },
    {
        numero: 4,
        id: "ferro",
        nome: "Picareta de Ferro",
        destaque: "⛓️ *4. PICARETA DE FERRO*",
        minGold: 38,
        maxGold: 62,
        precoProximo: 650
    },
    {
        numero: 5,
        id: "ouro",
        nome: "Picareta de Ouro",
        destaque: "🪙 *5. PICARETA DE OURO*",
        minGold: 62,
        maxGold: 95,
        precoProximo: 1150
    },
    {
        numero: 6,
        id: "redstone",
        nome: "Picareta de Redstone",
        destaque: "🔴 *6. PICARETA DE REDSTONE*",
        minGold: 95,
        maxGold: 140,
        precoProximo: 1900
    },
    {
        numero: 7,
        id: "lapis",
        nome: "Picareta de Lápis-Lazúli",
        destaque: "🔵 *7. PICARETA DE LÁPIS-LAZÚLI*",
        minGold: 140,
        maxGold: 200,
        precoProximo: 3000
    },
    {
        numero: 8,
        id: "diamante",
        nome: "Picareta de Diamante",
        destaque: "💎 *8. PICARETA DE DIAMANTE*",
        minGold: 200,
        maxGold: 285,
        precoProximo: 4800
    },
    {
        numero: 9,
        id: "esmeralda",
        nome: "Picareta de Esmeralda",
        destaque: "💚 *9. PICARETA DE ESMERALDA*",
        minGold: 285,
        maxGold: 400,
        precoProximo: 7500
    },
    {
        numero: 10,
        id: "netherite",
        nome: "Picareta de Netherite",
        destaque: "🖤 *10. PICARETA DE NETHERITE*",
        minGold: 400,
        maxGold: 560,
        precoProximo: 12500
    },
    {
        numero: 11,
        id: "obsidiana",
        nome: "Picareta de Obsidiana Reforçada",
        destaque: "🟣 *11. PICARETA DE OBSIDIANA REFORÇADA*",
        minGold: 560,
        maxGold: 780,
        precoProximo: 21000
    },
    {
        numero: 12,
        id: "ametista",
        nome: "Picareta de Ametista Arcana",
        destaque: "🔮 *12. PICARETA DE AMETISTA ARCANA*",
        minGold: 780,
        maxGold: 1060,
        precoProximo: 36000
    },
    {
        numero: 13,
        id: "rubi",
        nome: "Picareta de Rubi Espectral",
        destaque: "❤️‍🔥 *13. PICARETA DE RUBI ESPECTRAL*",
        minGold: 1060,
        maxGold: 1420,
        precoProximo: 62000
    },
    {
        numero: 14,
        id: "titanio",
        nome: "Picareta de Titânio Sombrio",
        destaque: "🛡️ *14. PICARETA DE TITÂNIO SOMBRIO*",
        minGold: 1420,
        maxGold: 1900,
        precoProximo: 105000
    },
    {
        numero: 15,
        id: "abissal",
        nome: "Picareta de Cristal Abissal",
        destaque: "🌌 *15. PICARETA DE CRISTAL ABISSAL*",
        minGold: 1900,
        maxGold: 2550,
        precoProximo: 175000
    },
    {
        numero: 16,
        id: "astral",
        nome: "Picareta Estelar",
        destaque: "✨ *16. PICARETA ESTELAR*",
        minGold: 2550,
        maxGold: 3400,
        precoProximo: 290000
    },
    {
        numero: 17,
        id: "vulcanica",
        nome: "Picareta Vulcânica Ancestral",
        destaque: "🌋 *17. PICARETA VULCÂNICA ANCESTRAL*",
        minGold: 3400,
        maxGold: 4500,
        precoProximo: 480000
    },
    {
        numero: 18,
        id: "eter",
        nome: "Picareta do Éter",
        destaque: "💠 *18. PICARETA DO ÉTER*",
        minGold: 4500,
        maxGold: 6000,
        precoProximo: 800000
    },
    {
        numero: 19,
        id: "soberana",
        nome: "Picareta Soberana do Submundo",
        destaque: "👑 *19. PICARETA SOBERANA DO SUBMUNDO*",
        minGold: 6000,
        maxGold: 8200,
        precoProximo: 1350000
    },
    {
        numero: 20,
        id: "hutao_suprema",
        nome: "Picareta Suprema da Hu Tao",
        destaque: "👻🔥 *20. PICARETA SUPREMA DA HU TAO*",
        minGold: 8500,
        maxGold: 12000,
        precoProximo: null
    }
]

function extrairNumeroRpg(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function lerBancoRpg() {
    if (!fs.existsSync("./database")) {
        fs.mkdirSync("./database", { recursive: true })
    }

    if (!fs.existsSync(ARQUIVO_RPG)) {
        return {}
    }

    try {
        const conteudo = fs.readFileSync(ARQUIVO_RPG, "utf8")
        return conteudo.trim() === "" ? {} : JSON.parse(conteudo)
    } catch {
        return {}
    }
}

function salvarBancoRpg(dados) {
    if (!fs.existsSync("./database")) {
        fs.mkdirSync("./database", { recursive: true })
    }

    const formatado = {}
    for (const [chave, perfil] of Object.entries(dados || {})) {
        const norm = normalizarPerfil(perfil)
        formatado[chave] = {
            golds: norm.golds,
            picaretaNumero: norm.picaretaNumero,
            picaretaNome: norm.picaretaNome,
            nivelPicareta: norm.nivelPicareta,
            mineracoes: norm.mineracoes,
            escudo: norm.escudo,
            cachaca: norm.cachaca,
            vingancagold: norm.vingancagold
        }
    }

    fs.writeFileSync(ARQUIVO_RPG, JSON.stringify(formatado, null, 2))
}

function resolverIndicePicareta(base) {
    // 1. Se o usuário editou picaretaNumero (1 a 20) no JSON, usa ele
    const numBruto = Number(base.picaretaNumero)
    if (Number.isInteger(numBruto) && numBruto >= 1 && numBruto <= PICARETAS.length) {
        return numBruto - 1
    }

    // 2. Se o usuário editou picaretaNome no JSON (ex: "Picareta de Diamante" ou "8 - Picareta de Diamante")
    if (typeof base.picaretaNome === "string" && base.picaretaNome.trim()) {
        const limpo = base.picaretaNome.toLowerCase().trim()
        const matchPrefixo = limpo.match(/^(\d{1,2})\b/)
        if (matchPrefixo) {
            const n = parseInt(matchPrefixo[1], 10)
            if (n >= 1 && n <= PICARETAS.length) return n - 1
        }
        const porNome = PICARETAS.findIndex(
            p => limpo.includes(p.nome.toLowerCase()) || limpo.includes(p.id.toLowerCase())
        )
        if (porNome !== -1) return porNome
    }

    // 3. Fallback para nivelPicareta (0 a 19)
    const idxBruto = Number(base.nivelPicareta)
    if (Number.isInteger(idxBruto) && idxBruto >= 0 && idxBruto < PICARETAS.length) {
        return idxBruto
    }

    return 0
}

function normalizarPerfil(perfilBruto, agora = Date.now()) {
    const base = perfilBruto && typeof perfilBruto === "object" ? perfilBruto : {}
    const nivelPicareta = resolverIndicePicareta(base)
    const picareta = PICARETAS[nivelPicareta]
    const picaretaNumero = picareta.numero
    const picaretaNome = `${picareta.numero} - ${picareta.nome}`

    const mineracoes = Array.isArray(base.mineracoes)
        ? base.mineracoes.map(Number).filter(ts => Number.isFinite(ts) && (agora - ts) < UMA_HORA_MS)
        : []

    const goldsBruto = Number(base.golds ?? base.gold ?? base.dinheiro ?? 0)
    const golds = Number.isFinite(goldsBruto) && goldsBruto >= 0 ? Math.floor(goldsBruto) : 0

    return {
        golds,
        picaretaNumero,
        picaretaNome,
        nivelPicareta,
        mineracoes,
        escudo: Boolean(base.escudo),
        cachaca: Boolean(base.cachaca),
        vingancagold: Boolean(base.vingancagold)
    }
}

function obterJogador(banco, usuario, agora = Date.now()) {
    const numAlvo = extrairNumeroRpg(usuario)
    let chaveExistente = null

    if (banco[usuario] && typeof banco[usuario] === "object") {
        chaveExistente = usuario
    } else if (numAlvo) {
        chaveExistente = Object.keys(banco).find(k => extrairNumeroRpg(k) === numAlvo) || null
    }

    const chaveFinal = chaveExistente || usuario
    const perfil = normalizarPerfil(banco[chaveFinal], agora)
    banco[chaveFinal] = perfil
    return perfil
}

function obterPicareta(nivel) {
    const idx = Math.max(0, Math.min(PICARETAS.length - 1, Number(nivel) || 0))
    return PICARETAS[idx]
}

function obterProximaPicareta(nivel) {
    const idx = Number(nivel) || 0
    if (idx < 0 || idx >= PICARETAS.length - 1) return null
    return PICARETAS[idx + 1]
}

module.exports = {
    PICARETAS,
    LIMITE_MINERAR_HORA,
    UMA_HORA_MS,
    extrairNumeroRpg,
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador,
    obterPicareta,
    obterProximaPicareta
}