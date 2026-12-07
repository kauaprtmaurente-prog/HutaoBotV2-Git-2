const fs = require("fs")
const path = require("path")

const ARQUIVO_DONOS = path.resolve(__dirname, "donos.json")

// Dono principal fixo: +55 51 98174-6562 (aceita com e sem o 9 automaticamente)
const DONOS_FIXOS = [
    "5551981746562",
    "555181746562"
]

function extrairNumeroLimpo(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

// Gera variações do número brasileiro (com e sem o 9º dígito após o DDD)
function gerarVariacoesBr(numero) {
    const num = extrairNumeroLimpo(numero)
    if (!num) return []
    const set = new Set([num])

    if (num.startsWith("55") && num.length === 13) {
        // Ex.: 55 51 9 81746562 -> 55 51 81746562
        const ddd = num.slice(2, 4)
        const nono = num.slice(4, 5)
        const resto = num.slice(5)
        if (nono === "9") {
            set.add(`55${ddd}${resto}`)
        }
    } else if (num.startsWith("55") && num.length === 12) {
        // Ex.: 55 51 81746562 -> 55 51 9 81746562
        const ddd = num.slice(2, 4)
        const resto = num.slice(4)
        set.add(`55${ddd}9${resto}`)
    }

    return Array.from(set)
}

function carregarDonosExtras() {
    try {
        if (!fs.existsSync(ARQUIVO_DONOS)) return []
        const raw = fs.readFileSync(ARQUIVO_DONOS, "utf8")
        if (!raw.trim()) return []
        const parsed = JSON.parse(raw)
        return Array.isArray(parsed) ? parsed.map(extrairNumeroLimpo).filter(Boolean) : []
    } catch {
        return []
    }
}

function salvarDonosExtras(lista) {
    try {
        const dir = path.dirname(ARQUIVO_DONOS)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        const unicos = Array.from(new Set((lista || []).map(extrairNumeroLimpo).filter(Boolean)))
        fs.writeFileSync(ARQUIVO_DONOS, JSON.stringify(unicos, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR DONOS:", err.message)
    }
}

function listarTodosDonos(sock = null) {
    const base = [...DONOS_FIXOS, ...carregarDonosExtras()]
    if (sock?.user?.id) {
        base.push(extrairNumeroLimpo(sock.user.id))
    }
    if (sock?.user?.lid) {
        base.push(extrairNumeroLimpo(sock.user.lid))
    }

    const todos = new Set()
    for (const item of base) {
        for (const v of gerarVariacoesBr(item)) {
            todos.add(v)
        }
    }
    return Array.from(todos)
}

function numeroEhDono(numeroOuJid, sock = null) {
    const variacoes = gerarVariacoesBr(numeroOuJid)
    if (variacoes.length === 0) return false
    const donos = new Set(listarTodosDonos(sock))
    return variacoes.some(v => donos.has(v))
}

async function verificarDonoMensagem(sock, msg) {
    // Se a mensagem partiu do próprio número onde o bot está conectado
    if (msg?.key?.fromMe) return true

    const jid = msg?.key?.remoteJid || ""
    const candidatos = [
        msg?.key?.participantAlt,
        msg?.key?.participant,
        !jid.endsWith("@g.us") ? jid : null
    ].filter(Boolean)

    for (const cand of candidatos) {
        if (numeroEhDono(cand, sock)) return true
    }

    // Se vier como @lid em grupo, resolve pelo participants do grupo
    if (jid.endsWith("@g.us")) {
        try {
            const grupo = await sock.groupMetadata(jid)
            const numsCand = new Set(candidatos.map(extrairNumeroLimpo).filter(Boolean))

            const membro = (grupo?.participants || []).find(p => {
                const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                if (campos.some(c => candidatos.includes(c))) return true
                return campos.some(c => numsCand.has(extrairNumeroLimpo(c)))
            })

            if (membro) {
                const camposMembro = [membro.id, membro.jid, membro.lid, membro.phoneNumber].filter(Boolean)
                if (camposMembro.some(c => numeroEhDono(c, sock))) {
                    return true
                }
            }
        } catch {}
    }

    return false
}

function adicionarDono(numeroOuJid) {
    const num = extrairNumeroLimpo(numeroOuJid)
    if (!num) return { ok: false, motivo: "numero_invalido" }
    if (numeroEhDono(num)) return { ok: false, motivo: "ja_dono", numero: num }

    const extras = carregarDonosExtras()
    extras.push(num)
    salvarDonosExtras(extras)
    return { ok: true, numero: num }
}

function removerDono(numeroOuJid) {
    const num = extrairNumeroLimpo(numeroOuJid)
    const variacoesAlvo = new Set(gerarVariacoesBr(num))
    const fixosSet = new Set(DONOS_FIXOS.flatMap(gerarVariacoesBr))

    if (Array.from(variacoesAlvo).some(v => fixosSet.has(v))) {
        return { ok: false, motivo: "dono_principal" }
    }

    const extras = carregarDonosExtras()
    const filtrados = extras.filter(item => {
        const vars = gerarVariacoesBr(item)
        return !vars.some(v => variacoesAlvo.has(v))
    })

    if (filtrados.length === extras.length) {
        return { ok: false, motivo: "nao_encontrado" }
    }

    salvarDonosExtras(filtrados)
    return { ok: true, numero: num }
}

module.exports = {
    DONOS_FIXOS,
    extrairNumeroLimpo,
    gerarVariacoesBr,
    carregarDonosExtras,
    listarTodosDonos,
    numeroEhDono,
    verificarDonoMensagem,
    adicionarDono,
    removerDono
}