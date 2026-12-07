const path = require("path")
const { lerJsonSeguro, salvarJsonSeguro } = require("./storageHelper")

const ARQUIVO_NOMES = path.join(__dirname, "nomes.json")

function registrarNomeMensagem(msg) {
    const pushName = String(msg?.pushName || "").trim()
    if (!pushName || /^\d+$/.test(pushName)) return

    const ids = [
        msg?.key?.participantAlt,
        msg?.key?.participant,
        msg?.key?.remoteJid
    ].filter(Boolean)

    if (ids.length === 0) return

    const banco = lerJsonSeguro(ARQUIVO_NOMES, {})
    let mudou = false

    for (const id of ids) {
        const limpo = String(id).trim()
        if (!limpo) continue
        if (banco[limpo] !== pushName) {
            banco[limpo] = pushName
            mudou = true
        }
    }

    if (mudou) {
        salvarJsonSeguro(ARQUIVO_NOMES, banco)
    }
}

function buscarNomeSalvo(ids = []) {
    const banco = lerJsonSeguro(ARQUIVO_NOMES, {})
    for (const id of ids) {
        if (id && banco[id]) return banco[id]
    }
    return null
}

module.exports = {
    registrarNomeMensagem,
    buscarNomeSalvo
}