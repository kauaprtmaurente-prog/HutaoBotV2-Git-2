const fs = require("fs")
const path = require("path")

const ARQUIVO_REL = path.resolve(__dirname, "relacionamentos.json")
const ARQUIVO_CASAMENTOS_LEGADO = path.resolve(__dirname, "casamentos.json")
const TEMPO_PEDIDO_MS = 60 * 1000
const EXIGIR_NAMORO_PARA_CASAR = true

const pedidosPendentes = new Map()

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function carregarBanco() {
    let base = {
        namoros: {},
        casamentos: {},
        filhos: {} // chave: numeroFilho -> { pais: [num1, num2], adotadoEm }
    }

    try {
        if (fs.existsSync(ARQUIVO_REL)) {
            const raw = fs.readFileSync(ARQUIVO_REL, "utf8")
            if (raw.trim()) {
                const parsed = JSON.parse(raw)
                base = {
                    namoros: parsed.namoros && typeof parsed.namoros === "object" ? parsed.namoros : {},
                    casamentos: parsed.casamentos && typeof parsed.casamentos === "object" ? parsed.casamentos : {},
                    filhos: parsed.filhos && typeof parsed.filhos === "object" ? parsed.filhos : {}
                }
            }
        }
    } catch {}

    // Migra casamentos antigos se existirem e o banco novo ainda estiver vazio
    if (Object.keys(base.casamentos).length === 0 && fs.existsSync(ARQUIVO_CASAMENTOS_LEGADO)) {
        try {
            const rawLeg = fs.readFileSync(ARQUIVO_CASAMENTOS_LEGADO, "utf8")
            if (rawLeg.trim()) {
                base.casamentos = JSON.parse(rawLeg)
            }
        } catch {}
    }

    return base
}

function salvarBanco(dados) {
    try {
        const dir = path.dirname(ARQUIVO_REL)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(ARQUIVO_REL, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR RELACIONAMENTOS:", err.message)
    }
}

function obterParceiroNamoro(usuarioOuNumero) {
    const num = extrairNumero(usuarioOuNumero)
    if (!num) return null
    const db = carregarBanco()
    const reg = db.namoros[num]
    if (!reg) return null
    return typeof reg === "string" ? reg : reg.parceiro || null
}

function registrarNamoro(jidA, jidB) {
    const numA = extrairNumero(jidA)
    const numB = extrairNumero(jidB)
    if (!numA || !numB || numA === numB) return false

    const agora = Date.now()
    const db = carregarBanco()

    db.namoros[numA] = { parceiro: numB, jid: jidB, desde: agora }
    db.namoros[numB] = { parceiro: numA, jid: jidA, desde: agora }

    salvarBanco(db)
    return true
}

function terminarNamoro(usuarioOuNumero) {
    const numA = extrairNumero(usuarioOuNumero)
    if (!numA) return { terminou: false, exParceiro: null }

    const db = carregarBanco()
    const atual = db.namoros[numA]
    if (!atual) return { terminou: false, exParceiro: null }

    const numB = typeof atual === "string" ? atual : atual.parceiro
    delete db.namoros[numA]

    if (numB && db.namoros[numB]) {
        const outro = db.namoros[numB]
        const pOutro = typeof outro === "string" ? outro : outro.parceiro
        if (pOutro === numA) {
            delete db.namoros[numB]
        }
    }

    salvarBanco(db)
    return { terminou: true, exParceiro: numB || null }
}

function obterConjuge(usuarioOuNumero) {
    const num = extrairNumero(usuarioOuNumero)
    if (!num) return null
    const db = carregarBanco()
    const reg = db.casamentos[num]
    if (!reg) return null
    return typeof reg === "string" ? reg : reg.conjuge || null
}

function registrarCasamento(jidA, jidB) {
    const numA = extrairNumero(jidA)
    const numB = extrairNumero(jidB)
    if (!numA || !numB || numA === numB) return false

    const agora = Date.now()
    const db = carregarBanco()

    db.casamentos[numA] = { conjuge: numB, jid: jidB, desde: agora }
    db.casamentos[numB] = { conjuge: numA, jid: jidA, desde: agora }

    // Garante vínculo de namoro também
    if (!db.namoros[numA]) db.namoros[numA] = { parceiro: numB, jid: jidB, desde: agora }
    if (!db.namoros[numB]) db.namoros[numB] = { parceiro: numA, jid: jidA, desde: agora }

    salvarBanco(db)
    return true
}

function divorciarUsuario(usuarioOuNumero) {
    const numA = extrairNumero(usuarioOuNumero)
    if (!numA) return { divorciou: false, exConjuge: null }

    const db = carregarBanco()
    const atual = db.casamentos[numA]
    if (!atual) return { divorciou: false, exConjuge: null }

    const numB = typeof atual === "string" ? atual : atual.conjuge
    delete db.casamentos[numA]

    if (numB && db.casamentos[numB]) {
        const outro = db.casamentos[numB]
        const cOutro = typeof outro === "string" ? outro : outro.conjuge
        if (cOutro === numA) {
            delete db.casamentos[numB]
        }
    }

    salvarBanco(db)
    return { divorciou: true, exConjuge: numB || null }
}

function registrarAdocao(paiJid, maeOuConjugeJid, filhoJid) {
    const numPai = extrairNumero(paiJid)
    const numConjuge = extrairNumero(maeOuConjugeJid)
    const numFilho = extrairNumero(filhoJid)
    if (!numPai || !numFilho || numPai === numFilho) return false

    const pais = Array.from(new Set([numPai, numConjuge].filter(n => n && n !== numFilho)))
    const db = carregarBanco()
    db.filhos[numFilho] = {
        pais,
        jidFilho: filhoJid,
        adotadoEm: Date.now()
    }
    salvarBanco(db)
    return true
}

function obterPaisDoFilho(filhoOuNumero) {
    const numFilho = extrairNumero(filhoOuNumero)
    if (!numFilho) return []
    const db = carregarBanco()
    return db.filhos[numFilho]?.pais || []
}

function obterFilhosDosPais(paiOuNumero) {
    const numPai = extrairNumero(paiOuNumero)
    if (!numPai) return []
    const db = carregarBanco()
    return Object.entries(db.filhos)
        .filter(([, info]) => Array.isArray(info?.pais) && info.pais.includes(numPai))
        .map(([numFilho]) => numFilho)
}

function removerFilho(filhoOuNumero) {
    const numFilho = extrairNumero(filhoOuNumero)
    if (!numFilho) return false
    const db = carregarBanco()
    if (!db.filhos[numFilho]) return false
    delete db.filhos[numFilho]
    salvarBanco(db)
    return true
}

function criarPedidoPendente(tipo, jid, quemPediuJid, alvoJid, alvoIdsExtras = [], extra = {}) {
    const quemPediuNum = extrairNumero(quemPediuJid)
    const alvoNum = extrairNumero(alvoJid)
    const todosIds = Array.from(
        new Set([alvoJid, alvoNum, ...alvoIdsExtras].filter(Boolean))
    )
    const chave = `${tipo}:${jid}:${alvoNum || alvoJid}`
    const expiraEm = Date.now() + TEMPO_PEDIDO_MS

    for (const [k, v] of pedidosPendentes.entries()) {
        if (v.tipo === tipo && v.jid === jid && v.alvoNum === alvoNum) {
            pedidosPendentes.delete(k)
        }
    }

    const pedido = {
        chave,
        tipo, // "namoro" | "casamento" | "adocao"
        jid,
        quemPediuJid,
        quemPediuNum,
        alvoJid,
        alvoNum,
        alvoIds: todosIds,
        extra,
        expiraEm
    }

    pedidosPendentes.set(chave, pedido)
    return pedido
}

function obterPedidoPendente(jid, candidatosUsuario = [], tipoFiltro = null) {
    const lista = Array.isArray(candidatosUsuario)
        ? candidatosUsuario.filter(Boolean)
        : [candidatosUsuario].filter(Boolean)

    const nums = new Set(lista.map(extrairNumero).filter(Boolean))
    const setIds = new Set(lista.map(String))
    const agora = Date.now()

    for (const [chave, pedido] of pedidosPendentes.entries()) {
        if (agora > pedido.expiraEm) {
            pedidosPendentes.delete(chave)
            continue
        }

        if (pedido.jid !== jid) continue
        if (tipoFiltro && pedido.tipo !== tipoFiltro) continue

        const bateuNum = pedido.alvoNum && nums.has(pedido.alvoNum)
        const bateuId = (pedido.alvoIds || []).some(id => {
            if (setIds.has(String(id))) return true
            const n = extrairNumero(id)
            return Boolean(n && nums.has(n))
        })

        if (bateuNum || bateuId) {
            return pedido
        }
    }

    return null
}

function removerPedidoPendente(pedidoOuChave) {
    if (!pedidoOuChave) return
    const chave = typeof pedidoOuChave === "string" ? pedidoOuChave : pedidoOuChave.chave
    if (chave) pedidosPendentes.delete(chave)
}

module.exports = {
    TEMPO_PEDIDO_MS,
    EXIGIR_NAMORO_PARA_CASAR,
    extrairNumero,
    carregarBanco,
    salvarBanco,
    obterParceiroNamoro,
    registrarNamoro,
    terminarNamoro,
    obterConjuge,
    registrarCasamento,
    divorciarUsuario,
    registrarAdocao,
    obterPaisDoFilho,
    obterFilhosDosPais,
    removerFilho,
    criarPedidoPendente,
    obterPedidoPendente,
    removerPedidoPendente
}