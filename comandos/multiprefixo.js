const { verificarDonoMensagem } = require("../database/donoHelper")
const {
    carregarConfigPrefixo,
    salvarConfigPrefixo
} = require("../database/prefixoHelper")

module.exports = {
    nome: "multiprefixo",
    alias: ["multiplefixo", "multiprefixos"],

    executar: async (sock, msg, texto = "", args = []) => {
        const jid = msg.key.remoteJid
        const ehDono = await verificarDonoMensagem(sock, msg)
        if (!ehDono) {
            return sock.sendMessage(jid, { text: "🚫 Apenas os donos do bot podem usar este comando." }, { quoted: msg })
        }

        const cfg = carregarConfigPrefixo()
        const argBruto = (Array.isArray(args) && args[0])
            ? args[0]
            : String(texto || "").trim().split(/\s+/)[1] || ""
        const opcao = String(argBruto).toLowerCase()

        if (opcao === "on" || opcao === "ativar" || opcao === "1") {
            cfg.multiprefixo = true
        } else if (opcao === "off" || opcao === "desativar" || opcao === "0") {
            cfg.multiprefixo = false
        } else {
            cfg.multiprefixo = !cfg.multiprefixo
        }

        salvarConfigPrefixo(cfg)

        const status = cfg.multiprefixo ? "✅ *ATIVADO*" : "❌ *DESATIVADO*"
        const ativos = cfg.multiprefixo ? cfg.lista.join("  ") : cfg.prefixoPrincipal

        return sock.sendMessage(jid, {
            text:
`⚙️ *SISTEMA DE MULTIPREFIXO*

• *Status:* ${status}
• *Prefixo(s) ativo(s):* ${ativos}
• *Todos salvos:* ${cfg.lista.join("  ")}

💡 Use */addprefixo !* (ou */addprefixo (!)*) para adicionar/trocar símbolos.`
        }, { quoted: msg })
    }
}