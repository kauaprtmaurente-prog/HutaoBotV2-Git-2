const cacheGrupos = new Map()
const TTL_MS = 30 * 1000 // 30 segundos

async function obterMetadataGrupoRapido(sock, jid) {
    if (!jid || !String(jid).endsWith("@g.us")) return null

    const agora = Date.now()
    const salvo = cacheGrupos.get(jid)
    if (salvo && (agora - salvo.timestamp) < TTL_MS) {
        return salvo.dados
    }

    const dados = await sock.groupMetadata(jid)
    cacheGrupos.set(jid, {
        dados,
        timestamp: agora
    })
    return dados
}

function invalidarCacheGrupo(jid) {
    cacheGrupos.delete(jid)
}

module.exports = {
    obterMetadataGrupoRapido,
    invalidarCacheGrupo
}