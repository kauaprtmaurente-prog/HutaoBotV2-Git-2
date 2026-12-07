const fs = require("fs")
const path = require("path")

const ARQUIVO_RANK = path.resolve(__dirname, "rank_corno.json")
const DURACAO_SEMANA_MS = 7 * 24 * 60 * 60 * 1000 // 7 dias

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function carregarRank() {
    try {
        if (!fs.existsSync(ARQUIVO_RANK)) return {}
        const raw = fs.readFileSync(ARQUIVO_RANK, "utf8")
        return raw.trim() === "" ? {} : JSON.parse(raw)
    } catch {
        return {}
    }
}

function salvarRank(dados) {
    try {
        const dir = path.dirname(ARQUIVO_RANK)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(ARQUIVO_RANK, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR RANK CORNO:", err.message)
    }
}

function garantirSemanaGrupo(banco, grupoJid, agora = Date.now()) {
    if (!banco[grupoJid] || typeof banco[grupoJid] !== "object") {
        banco[grupoJid] = {
            inicioSemana: agora,
            usuarios: {}
        }
    }

    if (agora - Number(banco[grupoJid].inicioSemana || 0) >= DURACAO_SEMANA_MS) {
        banco[grupoJid] = {
            inicioSemana: agora,
            usuarios: {}
        }
    }

    if (!banco[grupoJid].usuarios || typeof banco[grupoJid].usuarios !== "object") {
        banco[grupoJid].usuarios = {}
    }

    return banco[grupoJid]
}

function registrarMedicaoCorno(grupoJid, alvoJid, pct, nomeOpcional = "") {
    if (!grupoJid || !String(grupoJid).endsWith("@g.us")) return
    const num = extrairNumero(alvoJid)
    if (!num) return

    const agora = Date.now()
    const banco = carregarRank()
    const grupoData = garantirSemanaGrupo(banco, grupoJid, agora)

    const atual = grupoData.usuarios[num] || {
        numero: num,
        jid: alvoJid,
        nome: nomeOpcional || "",
        maiorPct: 0,
        ultimaPct: 0,
        vezesMedido: 0,
        atualizadoEm: agora
    }

    atual.jid = alvoJid || atual.jid
    if (nomeOpcional) atual.nome = nomeOpcional
    atual.ultimaPct = Number(pct)
    atual.maiorPct = Math.max(Number(atual.maiorPct || 0), Number(pct))
    atual.vezesMedido = Number(atual.vezesMedido || 0) + 1
    atual.atualizadoEm = agora

    grupoData.usuarios[num] = atual
    salvarRank(banco)
}

function obterTopCornoGrupo(grupoJid, limite = 5) {
    const agora = Date.now()
    const banco = carregarRank()
    const grupoData = garantirSemanaGrupo(banco, grupoJid, agora)
    salvarRank(banco)

    const lista = Object.values(grupoData.usuarios)
        .sort((a, b) => {
            if (b.maiorPct !== a.maiorPct) return b.maiorPct - a.maiorPct
            return b.ultimaPct - a.ultimaPct
        })
        .slice(0, limite)

    const restanteMs = Math.max(0, DURACAO_SEMANA_MS - (agora - grupoData.inicioSemana))
    return { lista, restanteMs }
}

module.exports = {
    extrairNumero,
    registrarMedicaoCorno,
    obterTopCornoGrupo
}