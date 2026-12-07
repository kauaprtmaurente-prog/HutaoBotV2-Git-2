const fs = require("fs")
const path = require("path")

const ARQUIVO_PETS = path.resolve(__dirname, "pets.json")
const INTERVALO_DECAIMENTO_FOME_MS = 30 * 60 * 1000 // a cada 30 min perde 5 de fome

const CATALOGO_PETS = {
    fantasminha: {
        id: "fantasminha",
        nome: "Fantasminha da Hu Tao",
        emoji: "👻",
        arquivo: "fantasminha",
        precoAdocao: 120,
        bonusBaseTrabalhoPct: 10,
        bonusPorNivelPct: 2,
        titulos: {
            filhote: "Espírito Travesso",
            adulto: "Assombração Experiente",
            lendario: "Lorde Espectral da Funerária"
        }
    },
    dragaozinho: {
        id: "dragaozinho",
        nome: "Dragãozinho de Brasa",
        emoji: "🐉",
        arquivo: "dragaozinho",
        precoAdocao: 220,
        bonusBaseTrabalhoPct: 12,
        bonusPorNivelPct: 2.5,
        titulos: {
            filhote: "Filhote de Fagulha",
            adulto: "Draco Flamejante",
            lendario: "Soberano das Chamas Ancestrais"
        }
    },
    lobo: {
        id: "lobo",
        nome: "Lobo Sombrio",
        emoji: "🐺",
        arquivo: "lobo",
        precoAdocao: 180,
        bonusBaseTrabalhoPct: 10,
        bonusPorNivelPct: 2,
        titulos: {
            filhote: "Lobo Filhote",
            adulto: "Caçador da Noite",
            lendario: "Alfa Ancestral das Sombras"
        }
    },
    raposa: {
        id: "raposa",
        nome: "Raposa das Sombras",
        emoji: "🦊",
        arquivo: "raposa",
        precoAdocao: 190,
        bonusBaseTrabalhoPct: 12,
        bonusPorNivelPct: 2,
        titulos: {
            filhote: "Raposinha Astuta",
            adulto: "Raposa Ilusionista",
            lendario: "Nove-Caudas Místico"
        }
    },
    coruja: {
        id: "coruja",
        nome: "Coruja Arcana",
        emoji: "🦉",
        arquivo: "coruja",
        precoAdocao: 160,
        bonusBaseTrabalhoPct: 11,
        bonusPorNivelPct: 2,
        titulos: {
            filhote: "Corujinha Curiosa",
            adulto: "Sentinela Arcana",
            lendario: "Oráculo Supremo da Névoa"
        }
    },
    gatodasorte: {
        id: "gatodasorte",
        nome: "Gato da Sorte",
        emoji: "🐱",
        arquivo: "gatodasorte",
        precoAdocao: 200,
        bonusBaseTrabalhoPct: 11,
        bonusPorNivelPct: 2.5,
        titulos: {
            filhote: "Gatinho Sortudo",
            adulto: "Felino da Fortuna",
            lendario: "Espírito Dourado da Sorte"
        }
    },
    golem: {
        id: "golem",
        nome: "Golem de Pedra",
        emoji: "🪨",
        arquivo: "golem",
        precoAdocao: 210,
        bonusBaseTrabalhoPct: 10,
        bonusPorNivelPct: 2,
        titulos: {
            filhote: "Pedrinha Viva",
            adulto: "Guardião de Granito",
            lendario: "Colosso Primordial"
        }
    },
    fenix: {
        id: "fenix",
        nome: "Fênix de Cinzas",
        emoji: "🔥",
        arquivo: "fenix",
        precoAdocao: 260,
        bonusBaseTrabalhoPct: 15,
        bonusPorNivelPct: 3,
        titulos: {
            filhote: "Brasa Renascente",
            adulto: "Ave Solar",
            lendario: "Fênix Imortal das Cinzas"
        }
    }
}

function extrairNumeroPet(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function carregarBancoPets() {
    try {
        if (!fs.existsSync(ARQUIVO_PETS)) return {}
        const raw = fs.readFileSync(ARQUIVO_PETS, "utf8")
        return raw.trim() === "" ? {} : JSON.parse(raw)
    } catch {
        return {}
    }
}

function salvarBancoPets(dados) {
    try {
        const dir = path.dirname(ARQUIVO_PETS)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(ARQUIVO_PETS, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR PETS:", err.message)
    }
}

function xpParaProximoNivel(level) {
    const lv = Math.max(1, Number(level) || 1)
    return lv * 100
}

function obterEstagioPet(level) {
    const lv = Math.max(1, Number(level) || 1)
    if (lv >= 25) {
        return { chave: "lendario", nome: "Ancião / Lendário", emoji: "👑", bonusEstagioPct: 8 }
    }
    if (lv >= 10) {
        return { chave: "adulto", nome: "Adulto", emoji: "⚡", bonusEstagioPct: 4 }
    }
    return { chave: "filhote", nome: "Filhote", emoji: "🌱", bonusEstagioPct: 0 }
}

function obterTituloPet(pet) {
    const spec = CATALOGO_PETS[pet?.especie]
    if (!spec) return "Aventureiro"
    const estagio = obterEstagioPet(pet?.level || 1)
    return spec.titulos?.[estagio.chave] || estagio.nome
}

function normalizarPet(raw, agora = Date.now()) {
    if (!raw || !raw.especie || !CATALOGO_PETS[raw.especie]) return null

    const spec = CATALOGO_PETS[raw.especie]
    let level = Math.max(1, Number(raw.level) || 1)
    let xp = Math.max(0, Number(raw.xp) || 0)
    let fome = Math.max(0, Math.min(100, Number(raw.fome ?? 85)))
    let felicidade = Math.max(0, Math.min(100, Number(raw.felicidade ?? 85)))
    const ultimaAtualizacao = Number(raw.ultimaAtualizacao || raw.adotadoEm || agora)

    // Decaimento natural de fome com o passar do tempo
    if (agora > ultimaAtualizacao) {
        const ciclos = Math.floor((agora - ultimaAtualizacao) / INTERVALO_DECAIMENTO_FOME_MS)
        if (ciclos > 0) {
            fome = Math.max(0, fome - ciclos * 5)
            felicidade = Math.max(10, felicidade - ciclos * 2)
        }
    }

    while (xp >= xpParaProximoNivel(level)) {
        xp -= xpParaProximoNivel(level)
        level += 1
    }

    return {
        especie: raw.especie,
        apelido: raw.apelido ? String(raw.apelido).trim().slice(0, 22) : spec.nome,
        trocasNome: Math.max(0, Number(raw.trocasNome || 0)),
        level,
        xp,
        fome,
        felicidade,
        ultimoTreino: Number(raw.ultimoTreino || 0),
        ultimoCarinho: Number(raw.ultimoCarinho || 0),
        passeioInicio: Number(raw.passeioInicio || 0),
        passeioDuracaoMs: Number(raw.passeioDuracaoMs || 0),
        ultimaAtualizacao: agora,
        adotadoEm: Number(raw.adotadoEm || agora)
    }
}

function obterPetUsuario(usuarioOuNumero, persistirAtualizacao = false) {
    const num = extrairNumeroPet(usuarioOuNumero)
    if (!num) return null
    const agora = Date.now()
    const db = carregarBancoPets()
    const pet = normalizarPet(db[num], agora)
    if (!pet) return null

    if (persistirAtualizacao) {
        db[num] = pet
        salvarBancoPets(db)
    }
    return pet
}

function adotarPetUsuario(usuarioOuNumero, especieKey, apelidoCustom = null) {
    const num = extrairNumeroPet(usuarioOuNumero)
    const info = CATALOGO_PETS[especieKey]
    if (!num || !info) return null

    const agora = Date.now()
    const db = carregarBancoPets()
    const novoPet = normalizarPet({
        especie: info.id,
        apelido: apelidoCustom ? String(apelidoCustom).trim().slice(0, 22) : info.nome,
        trocasNome: apelidoCustom ? 1 : 0,
        level: 1,
        xp: 0,
        fome: 100,
        felicidade: 95,
        ultimoTreino: 0,
        ultimoCarinho: 0,
        passeioInicio: 0,
        passeioDuracaoMs: 0,
        adotadoEm: agora,
        ultimaAtualizacao: agora
    }, agora)

    db[num] = novoPet
    salvarBancoPets(db)
    return novoPet
}

function atualizarPetUsuario(usuarioOuNumero, mutadorFn) {
    const num = extrairNumeroPet(usuarioOuNumero)
    if (!num) return null

    const agora = Date.now()
    const db = carregarBancoPets()
    const pet = normalizarPet(db[num], agora)
    if (!pet) return null

    const nivelAntes = pet.level
    const atualizado = mutadorFn(pet, agora) || pet
    const normalFinal = normalizarPet(atualizado, agora)

    db[num] = normalFinal
    salvarBancoPets(db)

    return {
        pet: normalFinal,
        subiuNivel: normalFinal.level > nivelAntes,
        nivelAnterior: nivelAntes,
        novoNivel: normalFinal.level
    }
}

function adicionarXpPet(usuarioOuNumero, xpGanho, ajustes = {}) {
    return atualizarPetUsuario(usuarioOuNumero, (pet) => {
        pet.xp += Math.max(0, Number(xpGanho) || 0)
        if (typeof ajustes.deltaFome === "number") {
            pet.fome = Math.max(0, Math.min(100, pet.fome + ajustes.deltaFome))
        }
        if (typeof ajustes.deltaFelicidade === "number") {
            pet.felicidade = Math.max(0, Math.min(100, pet.felicidade + ajustes.deltaFelicidade))
        }
        if (typeof ajustes.ultimoTreino === "number") {
            pet.ultimoTreino = ajustes.ultimoTreino
        }
        if (typeof ajustes.ultimoCarinho === "number") {
            pet.ultimoCarinho = ajustes.ultimoCarinho
        }
        return pet
    })
}

function calcularBonusTrabalhoPct(pet) {
    const normal = normalizarPet(pet)
    if (!normal) return 0

    const spec = CATALOGO_PETS[normal.especie]
    const estagio = obterEstagioPet(normal.level)
    const niveisExtras = Math.max(0, normal.level - 1)

    let pct = spec.bonusBaseTrabalhoPct + (niveisExtras * spec.bonusPorNivelPct) + estagio.bonusEstagioPct

    // Fome baixa (< 25%) reduz o bônus pela metade até alimentar
    if (normal.fome < 25) {
        pct = pct * 0.5
    }

    return Number(pct.toFixed(1))
}

function calcularDefesaRouboPct(pet) {
    const normal = normalizarPet(pet)
    if (!normal) return 0
    const baseDefesa = normal.especie === "golem" ? 20 : normal.especie === "lobo" ? 15 : 5
    const bonusLv = (normal.level - 1) * 1.5
    return Math.min(65, Number((baseDefesa + bonusLv).toFixed(1)))
}

function carregarImagemPet(especieKey, level = 1) {
    const spec = CATALOGO_PETS[especieKey]
    if (!spec) return null

    const pastaMidia = path.resolve(__dirname, "..", "midia")
    const extensoes = [".png", ".jpg", ".jpeg", ".webp"]
    const candidatosBase = []

    if (level >= 25) {
        candidatosBase.push(`${spec.arquivo}_lendario`, `${spec.arquivo}_evo`, spec.arquivo)
    } else if (level >= 10) {
        candidatosBase.push(`${spec.arquivo}_evo`, spec.arquivo)
    } else {
        candidatosBase.push(spec.arquivo)
    }

    for (const base of candidatosBase) {
        for (const ext of extensoes) {
            const caminho = path.join(pastaMidia, `${base}${ext}`)
            if (fs.existsSync(caminho)) {
                return fs.readFileSync(caminho)
            }
        }
    }

    return null
}

module.exports = {
    CATALOGO_PETS,
    extrairNumeroPet,
    carregarBancoPets,
    salvarBancoPets,
    xpParaProximoNivel,
    obterEstagioPet,
    obterTituloPet,
    normalizarPet,
    obterPetUsuario,
    adotarPetUsuario,
    atualizarPetUsuario,
    adicionarXpPet,
    calcularBonusTrabalhoPct,
    calcularDefesaRouboPct,
    carregarImagemPet
}