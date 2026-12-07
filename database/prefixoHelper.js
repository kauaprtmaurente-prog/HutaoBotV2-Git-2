const path = require("path")
const { lerJsonSeguro, salvarJsonSeguro } = require("./storageHelper")

const ARQUIVO_PREFIXOS = path.resolve(__dirname, "prefixos.json")

const CONFIG_PADRAO = {
    multiprefixo: false,
    prefixoPrincipal: "/",
    lista: ["/"]
}

function carregarConfigPrefixo() {
    const dados = lerJsonSeguro(ARQUIVO_PREFIXOS, null)
    if (!dados || typeof dados !== "object") {
        return { ...CONFIG_PADRAO, lista: [...CONFIG_PADRAO.lista] }
    }

    const lista = Array.isArray(dados.lista) && dados.lista.length > 0
        ? Array.from(new Set(dados.lista.map(String)))
        : ["/"]

    const principal = lista.includes(dados.prefixoPrincipal)
        ? dados.prefixoPrincipal
        : lista[0]

    return {
        multiprefixo: Boolean(dados.multiprefixo),
        prefixoPrincipal: principal,
        lista
    }
}

function salvarConfigPrefixo(config) {
    salvarJsonSeguro(ARQUIVO_PREFIXOS, config)
}

// Limpa parênteses/colchetes/aspas caso o dono digite /addprefixo (!) ou /addprefixo [!]
function extrairSimboloPrefixo(entrada) {
    let limpo = String(entrada || "").trim()
    if (
        (limpo.startsWith("(") && limpo.endsWith(")")) ||
        (limpo.startsWith("[") && limpo.endsWith("]")) ||
        (limpo.startsWith("{") && limpo.endsWith("}")) ||
        (limpo.startsWith('"') && limpo.endsWith('"')) ||
        (limpo.startsWith("'") && limpo.endsWith("'"))
    ) {
        limpo = limpo.slice(1, -1).trim()
    }
    return limpo
}

// Aceita apenas símbolos (proíbe letras, números e espaços)
function validarSimboloPrefixo(simbolo) {
    if (!simbolo || simbolo.length > 3) return false
    if (/\s/.test(simbolo)) return false
    if (/[\p{L}\p{N}]/u.test(simbolo)) return false
    return true
}

function obterPrefixosAtivos() {
    const cfg = carregarConfigPrefixo()
    return cfg.multiprefixo ? cfg.lista : [cfg.prefixoPrincipal]
}

// Verifica se o texto começa com algum prefixo ativo e retorna { prefixo, semPrefixo }
function detectarPrefixo(texto) {
    const msgTexto = String(texto || "").trim()
    if (!msgTexto) return null

    // Ordena do maior para o menor caso exista prefixo de 2 símbolos (ex: "!!" antes de "!")
    const ativos = obterPrefixosAtivos().sort((a, b) => b.length - a.length)

    for (const pref of ativos) {
        if (msgTexto.startsWith(pref)) {
            const resto = msgTexto.slice(pref.length).trim()
            if (!resto) return null
            return {
                prefixo: pref,
                semPrefixo: resto
            }
        }
    }

    return null
}

module.exports = {
    carregarConfigPrefixo,
    salvarConfigPrefixo,
    extrairSimboloPrefixo,
    validarSimboloPrefixo,
    obterPrefixosAtivos,
    detectarPrefixo
}