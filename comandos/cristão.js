const { obterAlvoMensagem, enviarTematico } = require("../database/religiaoHelper")

function analisarCristao(pct) {
    if (pct <= 15) return "Passagem bem leve pelos ensinamentos cristãos neste sorteio."
    if (pct <= 40) return "Carrega alguns valores cristãos no dia a dia, sem exagero."
    if (pct <= 70) return "Boa sintonia com os ensinamentos de Jesus Cristo e tradição cristã."
    if (pct <= 90) return "Fé e referência cristã marcando presença forte por aqui!"
    return "Nível máximo — no topo da medição cristã!"
}

module.exports = {
    nome: "cristão",

    executar: async (sock, msg) => {
        const { tagAlvo } = obterAlvoMensagem(msg)
        const pct = Math.floor(Math.random() * 101)

        const legenda =
`✝️ *═ • 🕊️ • ═ 𝐂𝐑𝐈𝐒𝐓𝐈𝐀𝐍𝐈𝐒𝐌𝐎 ═ • 🕊️ • ═* ✝️

🕯️ *Alvo:* @${tagAlvo}
📊 *Medidor:* *${pct}%*

📖 *Raízes:* Baseado na vida e nos ensinamentos de Jesus Cristo; abrange católicos, protestantes, ortodoxos e outras vertentes.

💬 *Leitura:* ${analisarCristao(pct)}`

        await enviarTematico(sock, msg, {
            nome: "cristão",
            emojiReacao: "✝️",
            legenda,
            nomesMidia: ["cristão", "cristao", "cristianismo"]
        })
    }
}