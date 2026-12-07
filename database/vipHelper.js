const fs = require("fs")
const path = require("path")
const {
    extrairNumeroLimpo,
    gerarVariacoesBr,
    numeroEhDono,
    verificarDonoMensagem
} = require("./donoHelper")

const ARQUIVO_VIP = path.resolve(__dirname, "premium.json")

function carregarDadosVip() {
    const padrao = { grupos: [], usuarios: [] }
    try {
        if (!fs.existsSync(ARQUIVO_VIP)) return padrao
        const raw = fs.readFileSync(ARQUIVO_VIP, "utf8")
        if (!raw.trim()) return padrao
        const parsed = JSON.parse(raw)

        // Compatibilidade com o formato antigo (array de JIDs de grupos)
        if (Array.isArray(parsed)) {
            return {
                grupos: parsed.filter(Boolean),
                usuarios: []
            }
        }

        return {
            grupos: Array.isArray(parsed.grupos) ? parsed.grupos.filter(Boolean) : [],
            usuarios: Array.isArray(parsed.usuarios) ? parsed.usuarios.map(extrairNumeroLimpo).filter(Boolean) : []
        }
    } catch {
        return padrao
    }
}

function salvarDadosVip(dados) {
    try {
        const dir = path.dirname(ARQUIVO_VIP)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        const limpo = {
            grupos: Array.from(new Set((dados.grupos || []).filter(Boolean))),
            usuarios: Array.from(new Set((dados.usuarios || []).map(extrairNumeroLimpo).filter(Boolean)))
        }
        fs.writeFileSync(ARQUIVO_VIP, JSON.stringify(limpo, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR VIP:", err.message)
    }
}

function grupoEhVip(jidGrupo) {
    if (!jidGrupo || !String(jidGrupo).endsWith("@g.us")) return false
    const dados = carregarDadosVip()
    return dados.grupos.includes(jidGrupo)
}

function usuarioEhVip(numeroOuJid, sock = null) {
    if (numeroEhDono(numeroOuJid, sock)) return true
    const variacoes = gerarVariacoesBr(numeroOuJid)
    if (variacoes.length === 0) return false
    const dados = carregarDadosVip()
    const setVips = new Set(dados.usuarios.flatMap(gerarVariacoesBr))
    return variacoes.some(v => setVips.has(v))
}

async function verificarAcessoVip(sock, msg) {
    // 1. Donos sempre têm VIP
    if (await verificarDonoMensagem(sock, msg)) {
        return { vip: true, motivo: "dono" }
    }

    const jid = msg?.key?.remoteJid || ""

    // 2. Se o grupo inteiro for VIP, qualquer membro do grupo usa os comandos VIP ali dentro
    if (jid.endsWith("@g.us") && grupoEhVip(jid)) {
        return { vip: true, motivo: "grupo" }
    }

    // 3. Verifica se o usuário específico é VIP (incluindo resolução de @lid em grupo)
    const candidatos = [
        msg?.key?.participantAlt,
        msg?.key?.participant,
        !jid.endsWith("@g.us") ? jid : null
    ].filter(Boolean)

    for (const c of candidatos) {
        if (usuarioEhVip(c, sock)) {
            return { vip: true, motivo: "usuario" }
        }
    }

    if (jid.endsWith("@g.us")) {
        try {
            const grupo = await sock.groupMetadata(jid)
            const numsCand = new Set(candidatos.map(extrairNumeroLimpo).filter(Boolean))
            const membro = (grupo?.participants || []).find(p => {
                const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                return campos.some(c => candidatos.includes(c) || numsCand.has(extrairNumeroLimpo(c)))
            })
            if (membro) {
                const camposMembro = [membro.id, membro.jid, membro.lid, membro.phoneNumber].filter(Boolean)
                if (camposMembro.some(c => usuarioEhVip(c, sock))) {
                    return { vip: true, motivo: "usuario" }
                }
            }
        } catch {}
    }

    return { vip: false, motivo: null }
}

function adicionarGrupoVip(jidGrupo) {
    const dados = carregarDadosVip()
    if (dados.grupos.includes(jidGrupo)) return false
    dados.grupos.push(jidGrupo)
    salvarDadosVip(dados)
    return true
}

function removerGrupoVip(jidGrupo) {
    const dados = carregarDadosVip()
    const antes = dados.grupos.length
    dados.grupos = dados.grupos.filter(g => g !== jidGrupo)
    salvarDadosVip(dados)
    return dados.grupos.length < antes
}

function adicionarUsuarioVip(numeroOuJid) {
    const num = extrairNumeroLimpo(numeroOuJid)
    if (!num) return { ok: false, motivo: "invalido" }
    if (usuarioEhVip(num)) return { ok: false, motivo: "ja_vip", numero: num }
    const dados = carregarDadosVip()
    dados.usuarios.push(num)
    salvarDadosVip(dados)
    return { ok: true, numero: num }
}

function removerUsuarioVip(numeroOuJid) {
    const num = extrairNumeroLimpo(numeroOuJid)
    const variacoesAlvo = new Set(gerarVariacoesBr(num))
    const dados = carregarDadosVip()
    const antes = dados.usuarios.length
    dados.usuarios = dados.usuarios.filter(u => !gerarVariacoesBr(u).some(v => variacoesAlvo.has(v)))
    salvarDadosVip(dados)
    return dados.usuarios.length < antes
}

module.exports = {
    carregarDadosVip,
    salvarDadosVip,
    grupoEhVip,
    usuarioEhVip,
    verificarAcessoVip,
    adicionarGrupoVip,
    removerGrupoVip,
    adicionarUsuarioVip,
    removerUsuarioVip
}