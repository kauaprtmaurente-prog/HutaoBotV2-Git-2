const { verificarDonoMensagem } = require("../database/donoHelper")
const { gerarKeyAssinada } = require("../database/licencaHelper")

module.exports = {
    nome: "gerarkey",
    descricao: "Gera uma Key de ativação assinada para clientes (apenas dono).",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const ehDono = await verificarDonoMensagem(sock, msg)
            if (!ehDono) {
                return sock.sendMessage(jid, {
                    text: "⛔ Apenas o dono do bot pode gerar Keys."
                }, { quoted: msg })
            }

            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            // Exemplos:
            // /gerarkey 30               -> 30 dias para qualquer número
            // /gerarkey 30 5551999999999 -> 30 dias travado só nesse número
            // /gerarkey 0                -> Vitalícia
            const partes = textoBruto.replace(/^\/gerarkey\s*/i, "").trim().split(/\s+/).filter(Boolean)
            const dias = partes[0] !== undefined ? Number(partes[0]) : 30
            const numeroAlvo = partes[1] ? partes[1].replace(/\D/g, "") : ""

            if (!Number.isFinite(dias) || dias < 0) {
                return sock.sendMessage(jid, {
                    text:
`🔑 *GERADOR DE KEYS*

• \`/gerarkey 30\` — Gera key de 30 dias
• \`/gerarkey 30 5551999999999\` — Gera key de 30 dias só para esse número
• \`/gerarkey 0\` — Gera key vitalícia`
                }, { quoted: msg })
            }

            const key = gerarKeyAssinada(dias, numeroAlvo)
            const descPrazo = dias === 0 ? "♾️ Vitalícia" : `⏳ ${dias} dia(s)`
            const descNum = numeroAlvo ? `📱 Travada no número: *${numeroAlvo}*` : "🌐 Livre para 1 número"

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🔑✨ *𝐍𝐎𝐕𝐀 𝐊𝐄𝐘 𝐆𝐄𝐑𝐀𝐃𝐀* ✨🔑
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ${descPrazo}
├ ${descNum}
│
├ 📋 *Copie e envie ao cliente:*
\`/ativar ${key}\`
╰━━━•❅•°•❈•°•❅•━━━╯`
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /GERARKEY:", err)
        }
    }
}