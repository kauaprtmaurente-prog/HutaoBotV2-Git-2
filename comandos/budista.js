const { obterAlvoMensagem, enviarTematico } = require("../database/religiaoHelper")

function analisarBudista(pct) {
    if (pct <= 15) return "Ainda distante da calma e do desapego budista neste sorteio."
    if (pct <= 40) return "Respirando fundo e buscando um pouco mais de equilíbrio."
    if (pct <= 70) return "Clima tranquilo alinhado ao caminho do despertar e fim do sofrimento."
    if (pct <= 90) return "Paz interior e mente bem focada na vibração budista!"
    return "Nível máximo de serenidade no medidor budista!"
}

module.exports = {
    nome: "budista",

    executar: async (sock, msg) => {
        const { tagAlvo } = obterAlvoMensagem(msg)
        const pct = Math.floor(Math.random() * 101)

        const legenda =
`☸️ *❖ 🧘 ❖ 𝐁𝐔𝐃𝐈𝐒𝐌𝐎 • 𝐁𝐔𝐃𝐈𝐒𝐓𝐀 ❖ 🧘 ❖* ☸️

🪷 *Alvo:* @${tagAlvo}
📊 *Medidor:* *${pct}%*

🧘 *Raízes:* Baseado nos ensinamentos de Sidarta Gautama (o Buda), focado no fim do sofrimento e no despertar espiritual.

💬 *Leitura:* ${analisarBudista(pct)}`

        await enviarTematico(sock, msg, {
            nome: "budista",
            emojiReacao: "☸️",
            legenda,
            nomesMidia: ["budista", "budismo", "buda"]
        })
    }
}