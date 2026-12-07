const fs = require("fs")
const path = require("path")
const crypto = require("crypto")

const ARQUIVO_LICENCA = path.resolve(__dirname, "licenca.json")

// MUDE ESSA FRASE PARA UM SEGREDO SÓ SEU (use a mesma no seu site PythonAnywhere!)
const SEGREDO_MESTRE = "HUTAO_BOT_V2_CHAVE_SECRETA_2026_KAUAP"

// Coloque aqui a URL do seu site gratuito (ex: "https://seuusuario.pythonanywhere.com")
// Deixe "" enquanto ainda não subiu o site que ele valida pela assinatura criptográfica local
const URL_SERVIDOR_LICENCA = ""

function carregarLicenca() {
    const padrao = {
        keyBot: "",
        apiToken: "",
        numeroVinculado: "",
        expiraEm: 0,
        vitalicia: false,
        ultimaVerificacaoOnline: 0
    }

    try {
        if (!fs.existsSync(ARQUIVO_LICENCA)) return padrao
        const raw = fs.readFileSync(ARQUIVO_LICENCA, "utf8")
        if (!raw.trim()) return padrao
        return { ...padrao, ...JSON.parse(raw) }
    } catch {
        return padrao
    }
}

function salvarLicenca(dados) {
    try {
        const dir = path.dirname(ARQUIVO_LICENCA)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(ARQUIVO_LICENCA, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR LICENÇA:", err.message)
    }
}

function assinarPayload(payload) {
    return crypto
        .createHmac("sha256", SEGREDO_MESTRE)
        .update(payload)
        .digest("hex")
        .slice(0, 16)
        .toUpperCase()
}

// Gera uma Key assinada: HUTAO-<expiraMs_ou_0>-<numero_ou_LIVRE>-<assinatura>
function gerarKeyAssinada(dias = 30, numeroAlvo = "") {
    const diasNum = Number(dias)
    const expiraMs = diasNum > 0 ? Date.now() + diasNum * 24 * 60 * 60 * 1000 : 0
    const numLimpo = String(numeroAlvo || "").replace(/\D/g, "") || "LIVRE"
    const payload = `${expiraMs}:${numLimpo}`
    const assinatura = assinarPayload(payload)
    return `HUTAO-${expiraMs}-${numLimpo}-${assinatura}`
}

function validarKeyLocal(keyStr, numeroBotAtual = "") {
    const limpa = String(keyStr || "").trim().toUpperCase()
    const partes = limpa.split("-")
    if (partes.length !== 4 || partes[0] !== "HUTAO") {
        return { valida: false, motivo: "Formato de Key inválido." }
    }

    const expiraMs = Number(partes[1])
    const numKey = partes[2]
    const assinaturaRecebida = partes[3]

    if (!Number.isFinite(expiraMs) || expiraMs < 0) {
        return { valida: false, motivo: "Data de validade corrompida." }
    }

    const assinaturaEsperada = assinarPayload(`${expiraMs}:${numKey}`)
    if (assinaturaRecebida !== assinaturaEsperada) {
        return { valida: false, motivo: "Assinatura inválida! Essa Key é falsa ou foi alterada." }
    }

    const numAtualLimpo = String(numeroBotAtual || "").replace(/\D/g, "")
    if (numKey !== "LIVRE" && numAtualLimpo && numKey !== numAtualLimpo) {
        return { valida: false, motivo: `Esta Key pertence exclusivamente ao número ${numKey}.` }
    }

    if (expiraMs > 0 && Date.now() > expiraMs) {
        return { valida: false, motivo: "Sua licença expirou! Renove sua Key com o dono." }
    }

    return {
        valida: true,
        expiraEm: expiraMs,
        vitalicia: expiraMs === 0,
        numeroVinculado: numKey === "LIVRE" ? numAtualLimpo : numKey
    }
}

async function verificarLicencaCompleta(numeroBotAtual = "") {
    const lic = carregarLicenca()
    if (!lic.keyBot) {
        return { ativa: false, motivo: "Nenhuma Key ativada. Use /ativar SUA_KEY" }
    }

    // 1. Validação criptográfica local (impede key inventada ou data adulterada)
    const checkLocal = validarKeyLocal(lic.keyBot, numeroBotAtual)
    if (!checkLocal.valida) {
        return { ativa: false, motivo: checkLocal.motivo }
    }

    // 2. Se você já subiu seu site gratuito, valida online também (anti-clonagem e bloqueio remoto)
    if (URL_SERVIDOR_LICENCA) {
        try {
            const url = `${URL_SERVIDOR_LICENCA.replace(/\/$/, "")}/api/verificar?key=${encodeURIComponent(lic.keyBot)}&numero=${encodeURIComponent(numeroBotAtual)}`
            const resp = await fetch(url)
            if (resp.ok) {
                const json = await resp.json()
                if (!json.ativo) {
                    return { ativa: false, motivo: json.motivo || "Licença bloqueada ou expirada no servidor." }
                }
                lic.ultimaVerificacaoOnline = Date.now()
                salvarLicenca(lic)
            }
        } catch {
            // Se a internet oscilar momentaneamente mas o checkLocal passou e não expirou, mantém funcionando
        }
    }

    return {
        ativa: true,
        vitalicia: checkLocal.vitalicia,
        expiraEm: checkLocal.expiraEm,
        apiToken: lic.apiToken
    }
}

module.exports = {
    SEGREDO_MESTRE,
    URL_SERVIDOR_LICENCA,
    carregarLicenca,
    salvarLicenca,
    gerarKeyAssinada,
    validarKeyLocal,
    verificarLicencaCompleta
}