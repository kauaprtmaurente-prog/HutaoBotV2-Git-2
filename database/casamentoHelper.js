const fs = require("fs")
const path = require("path")

const ARQUIVO_CASAMENTOS = path.resolve(__dirname, "casamentos.json")
const TEMPO_PEDIDO_MS = 60 * 1000 // 1 minuto para responder "sim" ou "não"

// Pedidos pendentes em memória: chave -> { jid, quemPediuJid, quemPediuNum, pretendenteJid, pretendenteNum, pretendenteIds, expiraEm }
const pedidosPendentes = new Map()

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function carregarCasamentos() {
    try {
        if (!fs.existsSync(ARQUIVO_CASAMENTOS)) return {}
        const raw = fs.readFileSync(ARQUIVO_CASAMENTOS, "utf8")
        return raw.trim() === "" ? {} : JSON.parse(raw)
    } catch {
        return {}
    }
}

function salvarCasamentos(dados) {
    try {
        const dir = path.dirname(ARQUIVO_CASAMENTOS)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(ARQUIVO_CASAMENTOS, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR CASAMENTOS:", err.message)
    }
}

function obterConjuge(usuarioOuNumero) {
    const num = extrairNumero(usuarioOuNumero)
    if (!num) return null

    const casamentos = carregarCasamentos()
    const registro = casamentos[num]
    if (!registro) return null

    return typeof registro === "string" ? registro : registro.conjuge || null
}

function registrarCasamento(jidA, jidB) {
    const numA = extrairNumero(jidA)
    const numB = extrairNumero(jidB)
    if (!numA || !numB || numA === numB) return false

    const agora = Date.now()
    const casamentos = carregarCasamentos()

    casamentos[numA] = {
        conjuge: numB,
        jid: jidB,
        desde: agora
    }
    casamentos[numB] = {
        conjuge: numA,
        jid: jidA,
        desde: agora
    }

    salvarCasamentos(casamentos)
    return true
}

function divorciarUsuario(usuarioOuNumero) {
    const numA = extrairNumero(usuarioOuNumero)
    if (!numA) return { divorciou: false, exConjuge: null }

    const casamentos = carregarCasamentos()
    const atual = casamentos[numA]
    if (!atual) return { divorciou: false, exConjuge: null }

    const numB = typeof atual === "string" ? atual : atual.conjuge
    delete casamentos[numA]

    if (numB && casamentos[numB]) {
        const outro = casamentos[numB]
        const conjugeOutro = typeof outro === "string" ? outro : outro.conjuge
        if (conjugeOutro === numA) {
            delete casamentos[numB]
        }
    }

    salvarCasamentos(casamentos)
    return { divorciou: true, exConjuge: numB || null }
}

function criarPedidoCasamento(jid, quemPediuJid, pretendenteJid, pretendenteIdsExtras = []) {
    const quemPediuNum = extrairNumero(quemPediuJid)
    const pretendenteNum = extrairNumero(pretendenteJid)
    const todosIds = Array.from(
        new Set([pretendenteJid, pretendenteNum, ...pretendenteIdsExtras].filter(Boolean))
    )
    const chave = `${jid}:${pretendenteNum || pretendenteJid}`
    const expiraEm = Date.now() + TEMPO_PEDIDO_MS

    for (const [k, v] of pedidosPendentes.entries()) {
        if (v.jid === jid && v.pretendenteNum === pretendenteNum) {
            pedidosPendentes.delete(k)
        }
    }

    const pedido = {
        chave,
        jid,
        quemPediuJid,
        quemPediuNum,
        pretendenteJid,
        pretendenteNum,
        pretendenteIds: todosIds,
        expiraEm
    }

    pedidosPendentes.set(chave, pedido)
    return pedido
}

function obterPedidoPendente(jid, candidatosUsuario = []) {
    const listaCandidatos = Array.isArray(candidatosUsuario)
        ? candidatosUsuario.filter(Boolean)
        : [candidatosUsuario].filter(Boolean)

    const numsCandidatos = new Set(listaCandidatos.map(extrairNumero).filter(Boolean))
    const setCandidatos = new Set(listaCandidatos.map(String))
    const agora = Date.now()

    for (const [chave, pedido] of pedidosPendentes.entries()) {
        if (agora > pedido.expiraEm) {
            pedidosPendentes.delete(chave)
            continue
        }

        if (pedido.jid !== jid) continue

        const bateuNum = pedido.pretendenteNum && numsCandidatos.has(pedido.pretendenteNum)
        const bateuId = (pedido.pretendenteIds || []).some(id => {
            if (setCandidatos.has(String(id))) return true
            const n = extrairNumero(id)
            return Boolean(n && numsCandidatos.has(n))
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
    extrairNumero,
    carregarCasamentos,
    salvarCasamentos,
    obterConjuge,
    registrarCasamento,
    divorciarUsuario,
    criarPedidoCasamento,
    obterPedidoPendente,
    removerPedidoPendente
}