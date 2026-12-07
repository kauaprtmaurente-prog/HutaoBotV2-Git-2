const fs = require("fs")

const cacheArquivos = new Map()
const TTL_MS = 2000

function lerJsonRapido(caminho, padrao = null) {
    const agora = Date.now()
    const item = cacheArquivos.get(caminho)

    if (item && (agora - item.tempo) < TTL_MS) {
        return item.valor
    }

    if (!fs.existsSync(caminho)) {
        cacheArquivos.set(caminho, { valor: padrao, tempo: agora })
        return padrao
    }

    try {
        const conteudo = fs.readFileSync(caminho, "utf8")
        const parsed = conteudo && conteudo.trim() ? JSON.parse(conteudo) : padrao
        cacheArquivos.set(caminho, { valor: parsed, tempo: agora })
        return parsed
    } catch {
        return padrao
    }
}

function invalidarCacheArquivo(caminho) {
    if (caminho) {
        cacheArquivos.delete(caminho)
    } else {
        cacheArquivos.clear()
    }
}

module.exports = {
    lerJsonRapido,
    invalidarCacheArquivo
}