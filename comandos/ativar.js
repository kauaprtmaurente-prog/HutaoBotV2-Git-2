const {
    carregarLicenca,
    salvarLicenca,
    validarKeyLocal
} = require("../database/licencaHelper")

module.exports = {
    nome: "ativar",
    descricao: "Ativa a licença do bot usando a Key fornecida pelo dono.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const keyDigitada = textoBruto.replace(/^\/(ativar|setkey)\s*/i, "").trim()
            if (!keyDigitada) {
                return sock.sendMessage(jid, {
                    text:
`🔑 *ATIVAR LICENÇA DO BOT*

Envie o comando junto com a sua Key:
\`/ativar HUTAO-0-LIVRE-XXXXXXXXXXXX\``
                }, { quoted: msg })
            }

            const numBot = String(sock?.user?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "")
            const resultado = validarKeyLocal(keyDigitada, numBot)

            if (!resultado.valida) {
                return sock.sendMessage(jid, {
                    text: `⛔ *Falha na ativação:* ${resultado.motivo}`
                }, { quoted: msg })
            }

            const lic = carregarLicenca()
            lic.keyBot = keyDigitada.toUpperCase()
            lic.expiraEm = resultado.expiraEm
            lic.vitalicia = resultado.vitalicia
            lic.numeroVinculado = resultado.numeroVinculado || numBot
            salvarLicenca(lic)

            const validadeTexto = resultado.vitalicia
                ? "♾️ *Vitalícia (Sem vencimento)*"
                : `📅 *Até ${new Date(resultado.expiraEm).toLocaleDateString("pt-BR")}*`

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   ✅🔑 *𝐋𝐈𝐂𝐄𝐍𝐂̧𝐀 𝐀𝐓𝐈𝐕𝐀𝐃𝐀!* 🔑✅
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 🤖 *Bot:* HutaoBot V2
├ ⏳ *Validade:* ${validadeTexto}
├ 💡 *Dica:* Se tiver um token do site, configure com:
│   \`/settoken SEU_TOKEN\`
╰━━━•❅•°•❈•°•❅•━━━╯`
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ATIVAR:", err)
        }
    }
}