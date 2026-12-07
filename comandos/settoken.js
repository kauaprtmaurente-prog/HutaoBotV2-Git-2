const {
    carregarLicenca,
    salvarLicenca
} = require("../database/licencaHelper")

module.exports = {
    nome: "settoken",
    descricao: "Configura o token da API gratuita do site.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const token = textoBruto.replace(/^\/settoken\s*/i, "").trim()
            if (!token || token.length < 6) {
                return sock.sendMessage(jid, {
                    text:
`🎫 *CONFIGURAR TOKEN*

Cole o token gerado no site após o comando:
\`/settoken SEU_TOKEN_AQUI\``
                }, { quoted: msg })
            }

            const lic = carregarLicenca()
            lic.apiToken = token
            salvarLicenca(lic)

            await sock.sendMessage(jid, {
                text:
`✅ *Token configurado com sucesso!*

🔐 *Token salvo:* \`${token.slice(0, 4)}****${token.slice(-4)}\`
🚀 Os comandos integrados ao site já estão liberados!`
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /SETTOKEN:", err)
        }
    }
}