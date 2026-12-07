const fs = require("fs")
const path = require("path")
const os = require("os")

// Coloque aqui o(s) número(s) do dono sem @ ou símbolos, ex: ["5547999999999"]
const DONOS_AUTORIZADOS = []

function extrairNumeroLimpo(jid = "") {
    return String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "")
}

function limparPastaTemporariaSegura(dirAlvo, idadeMinimaMs = 15 * 60 * 1000, limiteItens = 400) {
    let removidos = 0
    let liberadosBytes = 0

    if (!dirAlvo || !fs.existsSync(dirAlvo)) {
        return { removidos, liberadosBytes }
    }

    const agora = Date.now()
    let entradas = []

    try {
        entradas = fs.readdirSync(dirAlvo, { withFileTypes: true })
    } catch {
        return { removidos, liberadosBytes }
    }

    for (const entrada of entradas.slice(0, limiteItens)) {
        const caminhoCompleto = path.join(dirAlvo, entrada.name)

        // Nunca toca em pastas críticas se por acaso caírem perto
        const nomeLower = entrada.name.toLowerCase()
        if (nomeLower === "auth" || nomeLower === "database" || nomeLower === "node_modules") {
            continue
        }

        try {
            const stat = fs.statSync(caminhoCompleto)
            if ((agora - stat.mtimeMs) < idadeMinimaMs) {
                continue
            }

            if (entrada.isDirectory()) {
                fs.rmSync(caminhoCompleto, { recursive: true, force: true })
                removidos++
            } else if (entrada.isFile()) {
                liberadosBytes += Number(stat.size || 0)
                fs.unlinkSync(caminhoCompleto)
                removidos++
            }
        } catch {
            // Arquivo em uso ou sem permissão: ignora com segurança
        }
    }

    return { removidos, liberadosBytes }
}

function formatarMB(bytes) {
    return `${(Number(bytes || 0) / (1024 * 1024)).toFixed(2)} MB`
}

module.exports = {
    nome: "/limparbot",
    async executar(sock, msg) {
        const jid = msg.key.remoteJid
        const remetente = msg.key.participantAlt || msg.key.participant || jid
        const numRemetente = extrairNumeroLimpo(remetente)

        // Se configurar DONOS_AUTORIZADOS, restringe o comando apenas a eles
        if (DONOS_AUTORIZADOS.length > 0 && !DONOS_AUTORIZADOS.includes(numRemetente)) {
            await sock.sendMessage(jid, {
                text: "⛔ Apenas o dono do bot pode usar o comando */limparbot*."
            }, { quoted: msg })
            return
        }

        const antesRam = process.memoryUsage().rss

        // 1) Limpa caches em memória opcionais expostos no global pelo index.js
        let cachesLimpos = 0
        const mapasGlobais = [
            global.cooldownUsuarios,
            global.historicoRajada,
            global.cacheGrupos
        ]
        for (const mapa of mapasGlobais) {
            if (mapa && typeof mapa.clear === "function") {
                mapa.clear()
                cachesLimpos++
            }
        }
        if (global.gruposAvisados && typeof global.gruposAvisados.clear === "function") {
            global.gruposAvisados.clear()
            cachesLimpos++
        }

        // Força GC apenas se o Node foi iniciado com --expose-gc
        if (typeof global.gc === "function") {
            try {
                global.gc()
            } catch {}
        }

        // 2) Limpa apenas pastas temporárias próprias do bot (se existirem)
        const raizBot = path.resolve(__dirname, "..")
        const tempBot1 = limparPastaTemporariaSegura(path.join(raizBot, "temp"), 5 * 60 * 1000, 200)
        const tempBot2 = limparPastaTemporariaSegura(path.join(raizBot, "tmp"), 5 * 60 * 1000, 200)

        // 3) Limpeza leve e segura de temporários antigos do PC (%TEMP%)
        const tempPc = limparPastaTemporariaSegura(os.tmpdir(), 30 * 60 * 1000, 350)

        const depoisRam = process.memoryUsage().rss
        const totalItens = tempBot1.removidos + tempBot2.removidos + tempPc.removidos
        const totalBytes = tempBot1.liberadosBytes + tempBot2.liberadosBytes + tempPc.liberadosBytes

        await sock.sendMessage(jid, {
            text:
`🧹 *LIMPEZA CONCLUÍDA — /limparbot*

• *Caches em memória limpos:* ${cachesLimpos}
• *Arquivos/pastas temp removidos:* ${totalItens}
• *Espaço temp liberado:* ${formatarMB(totalBytes)}
• *RAM do bot:* ${formatarMB(antesRam)} ➔ ${formatarMB(depoisRam)}
• *Conexão e banco de dados:* preservados ✅`
        }, { quoted: msg })
    }
}