const { obterAlvoMensagem, enviarTematico } = require("../database/religiaoHelper")

function analisarMuculmano(pct) {
    if (pct <= 15) return "Percentual bem baixo no radar islâmico desta rodada."
    if (pct <= 40) return "Pequena aproximação com os temas da tradição islâmica."
    if (pct <= 70) return "Meio termo equilibrado com referências ligadas ao Alcorão e ao islamismo."
    if (pct <= 90) return "Porcentagem bem alta na escala muçulmana!"
    return "Marca máxima alcançada no medidor muçulmano!"
}

module.exports = {
    nome: "muçulmano",

    executar: async (sock, msg) => {
        const { tagAlvo } = obterAlvoMensagem(msg)
        const pct = Math.floor(Math.random() * 101)

        const legenda =
`☪️ *༺ 🌙 ༻ 𝐈𝐒𝐋𝐀𝐌𝐈𝐒𝐌𝐎 • 𝐌𝐔Ç𝐔𝐋𝐌𝐀𝐍𝐎 ༺ 🌙 ༻* ☪️

🕌 *Alvo:* @${tagAlvo}
📊 *Medidor:* *${pct}%*

📜 *Raízes:* Baseado nos ensinamentos do profeta Maomé e no Alcorão, dividindo-se principalmente entre sunitas e xiitas.

💬 *Leitura:* ${analisarMuculmano(pct)}`

        await enviarTematico(sock, msg, {
            nome: "muçulmano",
            emojiReacao: "☪️",
            legenda,
            nomesMidia: ["muçulmano", "muculmano", "islamismo", "isla", "islã"]
        })
    }
}