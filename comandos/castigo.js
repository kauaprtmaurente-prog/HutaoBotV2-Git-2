const fs = require("fs")

module.exports = {
    nome: "castigo",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            await sock.sendMessage(jid, {
                react: { text: "🚫", key: msg.key }
            })
            return sock.sendMessage(jid, {
                text: "⛔ Este comando só funciona em grupos."
            })
        }

        const grupo = await sock.groupMetadata(jid)

        const participante =
            msg.key.participantAlt ||
            msg.key.participant ||
            ""

        const admExecutando = grupo.participants.find(p => {
            const ids = [p.id, p.phoneNumber, p.lid].filter(Boolean)
            return ids.includes(participante) &&
                (p.admin === "admin" || p.admin === "superadmin")
        })

        if (!admExecutando) {
            await sock.sendMessage(jid, {
                react: { text: "🚫", key: msg.key }
            })
            return sock.sendMessage(jid, {
                text: "⛔ Apenas *administradores* podem aplicar */castigo*."
            })
        }

        const texto =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            ""

        const alvo =
            msg.message?.extendedTextMessage
                ?.contextInfo
                ?.mentionedJid?.[0] ||
            msg.message?.extendedTextMessage
                ?.contextInfo
                ?.participant ||
            null

        if (!alvo) {
            await sock.sendMessage(jid, {
                react: { text: "🚫", key: msg.key }
            })
            return sock.sendMessage(jid, {
                text: "❌ Marque `@usuario` ou responda à mensagem da pessoa para aplicar */castigo*."
            })
        }

        // Busca todos os IDs do alvo no grupo (id, phoneNumber, lid) para nunca falhar por LID/JID
        const membroAlvo = grupo.participants.find(p => {
            const ids = [p.id, p.phoneNumber, p.lid].filter(Boolean)
            return ids.includes(alvo)
        })

        const idsAlvo = Array.from(
            new Set(
                [alvo, membroAlvo?.id, membroAlvo?.phoneNumber, membroAlvo?.lid].filter(Boolean)
            )
        )

        const args = texto.trim().split(/\s+/).slice(1)
        const tempoArg = args.find(parte => /^\d+[smhdw]$/i.test(parte)) || "30m"
        const valor = parseInt(tempoArg, 10) || 30
        const unidade = tempoArg.slice(-1).toLowerCase()

        let duracao = valor * 60 * 1000
        if (unidade === "s") duracao = valor * 1000
        else if (unidade === "m") duracao = valor * 60 * 1000
        else if (unidade === "h") duracao = valor * 60 * 60 * 1000
        else if (unidade === "d") duracao = valor * 24 * 60 * 60 * 1000
        else if (unidade === "w") duracao = valor * 7 * 24 * 60 * 60 * 1000

        const arquivo = "./database/castigos.json"
        let lista = []

        if (fs.existsSync(arquivo)) {
            try {
                const raw = fs.readFileSync(arquivo, "utf8")
                lista = raw.trim() === "" ? [] : JSON.parse(raw)
            } catch {
                lista = []
            }
        }

        lista = lista.filter(i => {
            if (i.expira <= Date.now()) return false
            if (i.grupo !== jid) return true
            const idsSalvos = Array.isArray(i.ids) ? i.ids : [i.usuario]
            return !idsSalvos.some(id => idsAlvo.includes(id))
        })

        lista.push({
            grupo: jid,
            usuario: alvo,
            ids: idsAlvo,
            admin: participante,
            expira: Date.now() + duracao,
            tentativas: 0
        })

        fs.mkdirSync("./database", { recursive: true })
        fs.writeFileSync(arquivo, JSON.stringify(lista, null, 2))

        await sock.sendMessage(jid, {
            text:
`⛓️ *CASTIGO APLICADO!*

• *Usuário:* @${String(alvo).split("@")[0]}
• *ADM:* @${String(participante).split("@")[0]}
• *Duração:* ${tempoArg}
• A pessoa está proibida de usar comandos do bot (mesmo se for ADM).`,
            mentions: [alvo, participante]
        })
    }
}