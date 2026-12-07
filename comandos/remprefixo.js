const { verificarDonoMensagem } = require("../database/donoHelper")
const {
    carregarConfigPrefixo,
    salvarConfigPrefixo,
    extrairSimboloPrefixo
} = require("../database/prefixoHelper")

module.exports = {
    nome: "remprefixo",
    alias: ["removerprefixo", "delprefixo"],

    executar: async (sock, msg, texto = "", args = []) => {
        const jid = msg.key.remoteJid
        const ehDono = await verificarDonoMensagem(sock, msg)
        if (!ehDono) {
            return sock.sendMessage(jid, { text: "🚫 Apenas os donos do bot podem usar este comando." }, { quoted: msg })
        }

        const entrada = args?.[0] || String(texto || "").trim().split(/\s+/).slice(1).join(" ")
        const alvo = extrairSimboloPrefixo(entrada)

        if (!alvo) {
            return sock.sendMessage(jid, {
                text: "⚠️ Informe qual prefixo deseja remover. Ex: `remprefixo !` ou `remprefixo (!)`"
            }, { quoted: msg })
        }

        const cfg = carregarConfigPrefixo()
        const indice = cfg.lista.indexOf(alvo)

        if (indice === -1) {
            return sock.sendMessage(jid, {
                text: `❌ O prefixo \`${alvo}\` não está na lista. Atuais: ${cfg.lista.join("  ")}`
            }, { quoted: msg })
        }

        cfg.lista.splice(indice, 1)

        if (cfg.lista.length === 0) {
            cfg.lista = ["/"]
            cfg.prefixoPrincipal = "/"
        } else if (cfg.prefixoPrincipal === alvo) {
            cfg.prefixoPrincipal = cfg.lista[0]
        }

        salvarConfigPrefixo(cfg)

        return sock.sendMessage(jid, {
            text:
`🗑️ *Prefixo removido!*

• *Removido:* \`${alvo}\`
• *Prefixo principal:* \`${cfg.prefixoPrincipal}\`
• *Lista atual:* ${cfg.lista.join("  ")}`
        }, { quoted: msg })
    }
}