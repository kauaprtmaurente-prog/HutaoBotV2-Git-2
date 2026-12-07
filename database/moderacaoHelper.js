const fs = require("fs")

const PASTA_DB = "./database"
const ARQUIVO_CASTIGOS = "./database/castigos.json"
const ARQUIVO_BLOQUEIOS = "./database/bloqueios.json"

function garantirPastaDb() {
    if (!fs.existsSync(PASTA_DB)) {
        fs.mkdirSync(PASTA_DB, { recursive: true })
    }
}

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function normalizarNomeComando(nomeCmd) {
    let limpo = String(nomeCmd || "").trim().toLowerCase()
    if (!limpo) return ""
    if (!limpo.startsWith("/")) {
        limpo = "/" + limpo
    }
    return limpo.split(/\s+/)[0]
}

function lerJsonSeguro(caminho, fallback) {
    garantirPastaDb()
    if (!fs.existsSync(caminho)) {
        return fallback
    }
    try {
        const raw = fs.readFileSync(caminho, "utf8")
        return raw.trim() === "" ? fallback : JSON.parse(raw)
    } catch {
        return fallback
    }
}

function salvarJsonSeguro(caminho, dados) {
    garantirPastaDb()
    fs.writeFileSync(caminho, JSON.stringify(dados, null, 2))
}

function lerCastigosAtivos(agora = Date.now()) {
    const lista = lerJsonSeguro(ARQUIVO_CASTIGOS, [])
    const arrayValido = Array.isArray(lista) ? lista : []
    const ativos = arrayValido.filter(item => Number(item?.expira || 0) > agora)

    if (ativos.length !== arrayValido.length) {
        salvarJsonSeguro(ARQUIVO_CASTIGOS, ativos)
    }

    return ativos
}

function salvarCastigos(lista) {
    salvarJsonSeguro(ARQUIVO_CASTIGOS, lista)
}

function buscarCastigoUsuario(grupoJid, usuarioJid, agora = Date.now()) {
    const ativos = lerCastigosAtivos(agora)
    const numAlvo = extrairNumero(usuarioJid)

    return ativos.find(item => {
        if (item.grupo !== grupoJid) return false
        const numItem = extrairNumero(item.usuario)
        return (
            item.usuario === usuarioJid ||
            (numAlvo && numItem && numAlvo === numItem)
        )
    }) || null
}

function aplicarCastigo({ grupoJid, usuarioJid, adminJid, duracaoMs, agora = Date.now() }) {
    const ativos = lerCastigosAtivos(agora)
    const numAlvo = extrairNumero(usuarioJid)

    const semAnterior = ativos.filter(item => {
        if (item.grupo !== grupoJid) return true
        const numItem = extrairNumero(item.usuario)
        return !(item.usuario === usuarioJid || (numAlvo && numItem && numAlvo === numItem))
    })

    const novoCastigo = {
        grupo: grupoJid,
        usuario: usuarioJid,
        admin: adminJid,
        expira: agora + duracaoMs,
        tentativas: 0,
        criadoEm: agora
    }

    semAnterior.push(novoCastigo)
    salvarCastigos(semAnterior)
    return novoCastigo
}

function registrarTentativaCastigo(grupoJid, usuarioJid, agora = Date.now()) {
    const ativos = lerCastigosAtivos(agora)
    const numAlvo = extrairNumero(usuarioJid)
    let castigoAtualizado = null

    for (const item of ativos) {
        if (item.grupo !== grupoJid) continue
        const numItem = extrairNumero(item.usuario)
        if (item.usuario === usuarioJid || (numAlvo && numItem && numAlvo === numItem)) {
            item.tentativas = (Number(item.tentativas) || 0) + 1
            castigoAtualizado = item
            break
        }
    }

    if (!castigoAtualizado) return null

    const atingiuTres = castigoAtualizado.tentativas >= 3
    if (atingiuTres) {
        castigoAtualizado.tentativas = 0
    }

    salvarCastigos(ativos)
    return {
        castigo: castigoAtualizado,
        atingiuTres
    }
}

function lerBloqueios(grupoJid) {
    const mapa = lerJsonSeguro(ARQUIVO_BLOQUEIOS, {})
    const listaGrupo = Array.isArray(mapa?.[grupoJid]) ? mapa[grupoJid] : []
    return listaGrupo.map(normalizarNomeComando).filter(Boolean)
}

function bloquearComando(grupoJid, comandoBruto) {
    const cmd = normalizarNomeComando(comandoBruto)
    if (!cmd) return { ok: false, motivo: "vazio" }

    const mapa = lerJsonSeguro(ARQUIVO_BLOQUEIOS, {})
    const listaGrupo = Array.isArray(mapa[grupoJid]) ? mapa[grupoJid].map(normalizarNomeComando) : []

    if (listaGrupo.includes(cmd)) {
        return { ok: true, jaBloqueado: true, comando: cmd }
    }

    listaGrupo.push(cmd)
    mapa[grupoJid] = listaGrupo
    salvarJsonSeguro(ARQUIVO_BLOQUEIOS, mapa)
    return { ok: true, jaBloqueado: false, comando: cmd }
}

function desbloquearComando(grupoJid, comandoBruto) {
    const cmd = normalizarNomeComando(comandoBruto)
    if (!cmd) return { ok: false, motivo: "vazio" }

    const mapa = lerJsonSeguro(ARQUIVO_BLOQUEIOS, {})
    const listaGrupo = Array.isArray(mapa[grupoJid]) ? mapa[grupoJid].map(normalizarNomeComando) : []

    if (!listaGrupo.includes(cmd)) {
        return { ok: false, motivo: "nao_bloqueado", comando: cmd }
    }

    mapa[grupoJid] = listaGrupo.filter(item => item !== cmd)
    salvarJsonSeguro(ARQUIVO_BLOQUEIOS, mapa)
    return { ok: true, comando: cmd }
}

function encontrarParticipanteNoGrupo(participants, identificadores) {
    if (!Array.isArray(participants)) return null

    const listaIds = (Array.isArray(identificadores) ? identificadores : [identificadores]).filter(Boolean)
    const numsAlvo = new Set(listaIds.map(id => extrairNumero(id)).filter(Boolean))

    return participants.find(p => {
        const camposMembro = [p.id, p.jid, p.lid].filter(Boolean)
        if (camposMembro.some(c => listaIds.includes(c))) {
            return true
        }
        const numsMembro = camposMembro.map(c => extrairNumero(c)).filter(Boolean)
        return numsMembro.some(n => numsAlvo.has(n))
    }) || null
}

async function verificarEhAdm(sock, jid, usuarioJid, msg = null) {
    if (!jid || !jid.endsWith("@g.us")) return false

    try {
        const meta = await sock.groupMetadata(jid)
        const candidatos = [
            usuarioJid,
            msg?.key?.participant,
            msg?.key?.participantAlt,
            sock?.user?.id,
            sock?.user?.lid
        ].filter(Boolean)

        const alvoCandidatos = [
            usuarioJid,
            msg?.key?.participant,
            msg?.key?.participantAlt
        ].filter(Boolean)

        const participante = encontrarParticipanteNoGrupo(meta.participants, alvoCandidatos)

        if (!participante) return false

        const cargo = String(participante.admin || participante.isAdmin || "").toLowerCase()
        return (
            cargo === "admin" ||
            cargo === "superadmin" ||
            participante.isSuperAdmin === true ||
            participante.admin === true
        )
    } catch {
        return false
    }
}

function parsearDuracaoMs(textoArgs) {
    const match = String(textoArgs || "").match(/\b(\d+)\s*(s|seg|m|min|h|hr|d|dia|dias)\b/i)
    if (!match) {
        return 30 * 60 * 1000
    }
    const valor = Number(match[1])
    const unidade = match[2].toLowerCase()
    if (unidade.startsWith("s")) return valor * 1000
    if (unidade.startsWith("m")) return valor * 60 * 1000
    if (unidade.startsWith("h")) return valor * 60 * 60 * 1000
    if (unidade.startsWith("d")) return valor * 24 * 60 * 60 * 1000
    return 30 * 60 * 1000
}

function formatarDuracao(ms) {
    const seg = Math.max(1, Math.ceil(ms / 1000))
    const dias = Math.floor(seg / 86400)
    const horas = Math.floor((seg % 86400) / 3600)
    const minutos = Math.floor((seg % 3600) / 60)
    const segundos = seg % 60

    const partes = []
    if (dias > 0) partes.push(`${dias}d`)
    if (horas > 0) partes.push(`${horas}h`)
    if (minutos > 0) partes.push(`${minutos}m`)
    if (dias === 0 && horas === 0 && segundos > 0) partes.push(`${segundos}s`)

    return partes.join(" ") || "1m"
}

module.exports = {
    extrairNumero,
    normalizarNomeComando,
    buscarCastigoUsuario,
    aplicarCastigo,
    registrarTentativaCastigo,
    lerBloqueios,
    bloquearComando,
    desbloquearComando,
    encontrarParticipanteNoGrupo,
    verificarEhAdm,
    parsearDuracaoMs,
    formatarDuracao
}