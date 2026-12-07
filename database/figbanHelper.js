const fs = require("fs")

const ARQUIVO_FIGBAN = "./database/figban.json"

function lerFigbans() {
    if (!fs.existsSync("./database")) {
        fs.mkdirSync("./database", { recursive: true })
    }
    if (!fs.existsSync(ARQUIVO_FIGBAN)) {
        return []
    }
    try {
        const raw = fs.readFileSync(ARQUIVO_FIGBAN, "utf8")
        return raw.trim() === "" ? [] : JSON.parse(raw)
    } catch {
        return []
    }
}

function salvarFigbans(lista) {
    if (!fs.existsSync("./database")) {
        fs.mkdirSync("./database", { recursive: true })
    }
    fs.writeFileSync(ARQUIVO_FIGBAN, JSON.stringify(lista, null, 2))
}

function extrairStickerMsg(conteudo) {
    let atual = conteudo
    while (atual) {
        if (atual.viewOnceMessage?.message) atual = atual.viewOnceMessage.message
        else if (atual.viewOnceMessageV2?.message) atual = atual.viewOnceMessageV2.message
        else if (atual.ephemeralMessage?.message) atual = atual.ephemeralMessage.message
        else break
    }
    return atual?.stickerMessage || null
}

function gerarAssinaturaSticker(stickerMsg) {
    if (!stickerMsg) return null

    if (stickerMsg.fileSha256) {
        const hash = Buffer.isBuffer(stickerMsg.fileSha256)
            ? stickerMsg.fileSha256.toString("base64")
            : Buffer.from(Object.values(stickerMsg.fileSha256)).toString("base64")
        if (hash) return `sha256:${hash}`
    }

    if (stickerMsg.mediaKey) {
        const key = Buffer.isBuffer(stickerMsg.mediaKey)
            ? stickerMsg.mediaKey.toString("base64")
            : Buffer.from(Object.values(stickerMsg.mediaKey)).toString("base64")
        if (key) return `key:${key}`
    }

    return null
}

function ehFigban(stickerMsg) {
    const assinatura = gerarAssinaturaSticker(stickerMsg)
    if (!assinatura) return false
    const lista = lerFigbans()
    return lista.some(item => item.assinatura === assinatura)
}

function adicionarFigban(stickerMsg, adicionadoPor) {
    const assinatura = gerarAssinaturaSticker(stickerMsg)
    if (!assinatura) return { ok: false, motivo: "sem_assinatura" }

    const lista = lerFigbans()
    if (lista.some(item => item.assinatura === assinatura)) {
        return { ok: true, jaExistia: true, assinatura }
    }

    lista.push({
        assinatura,
        adicionadoPor: adicionadoPor || "desconhecido",
        criadoEm: Date.now()
    })
    salvarFigbans(lista)
    return { ok: true, jaExistia: false, assinatura }
}

module.exports = {
    extrairStickerMsg,
    gerarAssinaturaSticker,
    ehFigban,
    adicionarFigban
}