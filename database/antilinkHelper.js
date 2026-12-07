const fs = require("fs")

const PASTA_DB = "./database"
const ARQUIVO_ANTILINK = "./database/antilink.json"

function lerEstadoAntilink() {
    if (!fs.existsSync(PASTA_DB)) {
        fs.mkdirSync(PASTA_DB, { recursive: true })
    }
    if (!fs.existsSync(ARQUIVO_ANTILINK)) {
        return {}
    }
    try {
        const raw = fs.readFileSync(ARQUIVO_ANTILINK, "utf8")
        return raw.trim() === "" ? {} : JSON.parse(raw)
    } catch {
        return {}
    }
}

function salvarEstadoAntilink(mapa) {
    if (!fs.existsSync(PASTA_DB)) {
        fs.mkdirSync(PASTA_DB, { recursive: true })
    }
    fs.writeFileSync(ARQUIVO_ANTILINK, JSON.stringify(mapa, null, 2))
}

function antilinkEstaAtivo(grupoJid) {
    const mapa = lerEstadoAntilink()
    return Boolean(mapa?.[grupoJid])
}

function definirAntilink(grupoJid, ativo) {
    const mapa = lerEstadoAntilink()
    mapa[grupoJid] = Boolean(ativo)
    salvarEstadoAntilink(mapa)
}

function contemLink(texto) {
    if (!texto || typeof texto !== "string") return false
    const regexLink = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|vm\.tiktok\.com\/|vt\.tiktok\.com\/|[a-z0-9-]+\.(com|br|net|org|gg|io|xyz|me|tv|app|link)(\/|\s|$))/i
    return regexLink.test(texto)
}

module.exports = {
    antilinkEstaAtivo,
    definirAntilink,
    contemLink
}