const fs = require("fs")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

function lerJsonSeguro(caminho, padrao) {
    if (!fs.existsSync(caminho)) return padrao
    try {
        const raw = fs.readFileSync(caminho, "utf8")
        if (!raw || !raw.trim()) return padrao
        return JSON.parse(raw)
    } catch {
        return padrao
    }
}

module.exports = {
    nome: "status",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid

        let grupos = 0
        let mutes = 0
        let advertencias = 0

        try {
            const todosChats = Object.keys(sock.chats || {})
            grupos = todosChats.filter(c => c.endsWith("@g.us")).length

            if (jid && jid.endsWith("@g.us")) {
                await obterMetadataGrupoRapido(sock, jid)
                if (grupos === 0) grupos = 1
            }
        } catch {}

        const dadosMutes = lerJsonSeguro("./database/mutes.json", [])
        if (Array.isArray(dadosMutes)) {
            mutes = dadosMutes.filter(m => Number(m?.expira || 0) > Date.now()).length
        }

        const dadosAdv = lerJsonSeguro("./database/advertencias.json", [])
        if (Array.isArray(dadosAdv)) {
            advertencias = dadosAdv.length
        } else if (dadosAdv && typeof dadosAdv === "object") {
            advertencias = Object.keys(dadosAdv).length
        }

        const memoria = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2)
        const uptime = process.uptime()
        const horas = Math.floor(uptime / 3600)
        const minutos = Math.floor((uptime % 3600) / 60)
        const segundos = Math.floor(uptime % 60)

        await sock.sendMessage(jid, {
            react: {
                text: "📊",
                key: msg.key
            }
        })

        await sock.sendMessage(jid, {
            text:
`┏══════•❃༺✿༻❃•══════┓
├✯ 𝐄𝐒𝐓𝐀𝐃𝐎 𝐃𝐎 𝐁𝐎𝐓
│
├🤖 Nome:
│ HutaoBot
│
├👻 IA:
│ Hu Tao AI
│
├📚 Versão:
│ 2.0
│
├⏳ Online:
│ ${horas}h ${minutos}m ${segundos}s
│
├💾 Memória:
│ ${memoria} MB
│
├🔇 Mutes:
│ ${mutes}
│
├⚠️ Advertências:
│ ${advertencias}
│
├💀 Status:
│ Online ✅
┗══════•❃༺✿༻❃•══════┛`
        })
    }
}