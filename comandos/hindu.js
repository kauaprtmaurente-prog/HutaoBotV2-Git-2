const { obterAlvoMensagem, enviarTematico } = require("../database/religiaoHelper")

function analisarHindu(pct) {
    if (pct <= 15) return "Pouca vibração ligada a karma e dharma neste giro."
    if (pct <= 40) return "Um toque sutil das filosofias vindas da Índia."
    if (pct <= 70) return "Boa conexão com os conceitos de dharma, karma e ciclo de renascimento."
    if (pct <= 90) return "Energia hindu bem forte rodando por aqui!"
    return "Sintonizado no máximo no universo hindu!"
}

module.exports = {
    nome: "hindu",

    executar: async (sock, msg) => {
        const { tagAlvo } = obterAlvoMensagem(msg)
        const pct = Math.floor(Math.random() * 101)

        const legenda =
`🕉️ *【 🪷 • 𝐇𝐈𝐍𝐃𝐔Í𝐒𝐌𝐎 • 🪷 】* 🕉️

🪔 *Alvo:* @${tagAlvo}
📊 *Medidor:* *${pct}%*

🪷 *Raízes:* Tradição originária da Índia, com múltiplas vertentes, textos sagrados e conceitos como dharma, karma e reencarnação.

💬 *Leitura:* ${analisarHindu(pct)}`

        await enviarTematico(sock, msg, {
            nome: "hindu",
            emojiReacao: "🕉️",
            legenda,
            nomesMidia: ["hindu", "hinduismo", "hinduísmo"]
        })
    }
}