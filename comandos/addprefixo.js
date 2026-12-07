const { verificarDonoMensagem } = require("../database/donoHelper")
const {
    carregarConfigPrefixo,
    salvarConfigPrefixo,
    extrairSimboloPrefixo,
    validarSimboloPrefixo
} = require("../database/prefixoHelper")

module.exports = {
    nome: "addprefixo",

    executar: async (sock, msg, texto = "", args = []) => {
        const jid = msg.key.remoteJid
        const ehDono = await verificarDonoMensagem(sock, msg)
        if (!ehDono) {
            return sock.sendMessage(jid, { text: "🚫 Apenas os donos do bot podem usar este comando." }, { quoted: msg })
        }

        const entrada =
            (Array.isArray(args) && args[0])
                ? args[0]
                : String(texto || "").trim().split(/\s+/).slice(1).join(" ")

        const simbolo = extrairSimboloPrefixo(entrada)

        if (!validarSimboloPrefixo(simbolo)) {
            return sock.sendMessage(jid, {
                text:
`⚠️ *Prefixo inválido!*

• Envie apenas *símbolos* (sem letras, números ou espaços).
• *Exemplos válidos:* \`/addprefixo !\` ou \`/addprefixo (#)\`
• *Símbolos sugeridos:* \`!\`  \`#\`  \`$\`  \`+\`  \`.\`  \`*\`  \`?\``
            }, { quoted: msg })
        }

        const cfg = carregarConfigPrefixo()

        if (!cfg.lista.includes(simbolo)) {
            cfg.lista.push(simbolo)
        }

        if (cfg.multiprefixo) {
            salvarConfigPrefixo(cfg)
            return sock.sendMessage(jid, {
                text:
`✅ *Prefixo adicionado ao Multiprefixo!*

• *Novo símbolo:* \`${simbolo}\`
• *Prefixos ativos agora:* ${cfg.lista.join("  ")}`
            }, { quoted: msg })
        } else {
            cfg.prefixoPrincipal = simbolo
            salvarConfigPrefixo(cfg)
            return sock.sendMessage(jid, {
                text:
`✅ *Prefixo principal alterado!*

• *Prefixo ativo agora:* \`${simbolo}\`
• *Dica:* Se quiser usar \`/\` e \`${simbolo}\` ao mesmo tempo, ative o */multiprefixo*.`
            }, { quoted: msg })
        }
    }
}