const fs = require("fs")

const ARQUIVO_ADV = "./database/adv.json"

function lerBancoAdv() {
    if (!fs.existsSync(ARQUIVO_ADV)) {
        return {}
    }

    try {
        const conteudo = fs.readFileSync(ARQUIVO_ADV, "utf8")
        return conteudo.trim() === "" ? {} : JSON.parse(conteudo)
    } catch {
        return {}
    }
}

function extrairRegistroAdv(banco, jid, alvo) {
    // Suporta estrutura por grupo: banco[jid][alvo]
    if (banco?.[jid] && typeof banco[jid] === "object") {
        if (banco[jid][alvo] !== undefined) {
            return banco[jid][alvo]
        }
        const numeroAlvo = alvo.split("@")[0]
        const chaveEncontrada = Object.keys(banco[jid]).find(
            k => k.split("@")[0] === numeroAlvo
        )
        if (chaveEncontrada) {
            return banco[jid][chaveEncontrada]
        }
    }

    // Suporta estrutura plana com chave "grupo_usuario"
    const chaveComposta = `${jid}_${alvo}`
    if (banco?.[chaveComposta] !== undefined) {
        return banco[chaveComposta]
    }

    // Suporta estrutura direta por usuário: banco[alvo]
    if (banco?.[alvo] !== undefined) {
        return banco[alvo]
    }

    return null
}

module.exports = {
    nome: "veradv",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid

        if (!jid.endsWith("@g.us")) {
            await sock.sendMessage(jid, {
                react: {
                    text: "🚫",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text: "⛔ Este comando só funciona em grupos."
            })
        }

        const autor =
            msg.key.participantAlt ||
            msg.key.participant ||
            ""

        // Aceita usuário marcado, mensagem respondida ou o próprio autor do comando
        const alvo =
            msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
            msg.message?.extendedTextMessage?.contextInfo?.participant ||
            autor

        if (!alvo) {
            return sock.sendMessage(jid, {
                text: "❌ Não consegui identificar o usuário para consultar as advertências."
            })
        }

        const banco = lerBancoAdv()
        const registro = extrairRegistroAdv(banco, jid, alvo)

        let totalAdv = 0
        let motivos = []

        if (typeof registro === "number") {
            totalAdv = registro
        } else if (Array.isArray(registro)) {
            totalAdv = registro.length
            motivos = registro.map((item, i) => {
                if (typeof item === "string") return `${i + 1}. ${item}`
                return `${i + 1}. ${item?.motivo || "Sem motivo registrado"}`
            })
        } else if (registro && typeof registro === "object") {
            if (Array.isArray(registro.motivos)) {
                motivos = registro.motivos.map((m, i) => `${i + 1}. ${typeof m === "string" ? m : (m?.motivo || "Sem motivo")}`)
                totalAdv = registro.quantidade ?? registro.total ?? registro.adv ?? motivos.length
            } else {
                totalAdv = Number(registro.quantidade ?? registro.total ?? registro.adv ?? 0) || 0
            }
        }

        const blocoMotivos = motivos.length > 0
            ? `\n├✯ *Histórico:*\n│ ${motivos.join("\n│ ")}`
            : ""

        await sock.sendMessage(jid, {
            text:
`┏═════════•❃༺✿༻❃•═════════┓
├✯ *CONSULTA DE ADVERTÊNCIAS*
│
├✯ 👤 *Usuário:* @${alvo.split("@")[0]}
├✯ ⚠️ *Total:* *${totalAdv}*${blocoMotivos}
┗═════════•❃༺✿༻❃•═════════┛`,
            mentions: [alvo]
        })
    }
}