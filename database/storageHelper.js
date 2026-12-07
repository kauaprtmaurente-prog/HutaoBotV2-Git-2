const fs = require("fs")
const path = require("path")

function lerJsonSeguro(caminho, padrao = null) {
    if (!fs.existsSync(caminho)) return padrao
    try {
        const raw = fs.readFileSync(caminho, "utf8")
        if (!raw || !raw.trim()) return padrao
        return JSON.parse(raw)
    } catch {
        return padrao
    }
}

function salvarJsonSeguro(caminho, dados) {
    const pasta = path.dirname(caminho)
    if (!fs.existsSync(pasta)) {
        fs.mkdirSync(pasta, { recursive: true })
    }

    const temp = `${caminho}.${process.pid}.${Date.now()}.tmp`
    fs.writeFileSync(temp, JSON.stringify(dados, null, 2), "utf8")
    fs.renameSync(temp, caminho)
}

module.exports = {
    lerJsonSeguro,
    salvarJsonSeguro
}