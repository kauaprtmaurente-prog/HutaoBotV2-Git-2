const { obterAlvoMensagem, enviarTematico } = require("../database/religiaoHelper")

function analisarJudaico(pct) {
    if (pct <= 15) return "Porcentagem baixa neste sorteio ligado à tradição judaica."
    if (pct <= 40) return "Alguns traços leves ligados à história e à memória antiga."
    if (pct <= 70) return "Boa conexão com os temas da aliança, da Torá e da tradição judaica."
    if (pct <= 90) return "Percentual bem alto no medidor judaico!"
    return "No topo absoluto da medição judaica!"
}

module.exports = {
    nome: "judaico",

    executar: async (sock, msg) => {
        const { tagAlvo } = obterAlvoMensagem(msg)
        const pct = Math.floor(Math.random() * 101)

        const legenda =
`✡️ *✦ 🕯️ ✦ 𝐉𝐔𝐃𝐀Í𝐒𝐌𝐎 • 𝐉𝐔𝐃𝐀𝐈𝐂𝐎 ✦ 🕯️ ✦* ✡️

📜 *Alvo:* @${tagAlvo}
📊 *Medidor:* *${pct}%*

🕯️ *Raízes:* Religião monoteísta antiga ligada à aliança com Deus, à Torá e à história do povo judeu.

💬 *Leitura:* ${analisarJudaico(pct)}`

        await enviarTematico(sock, msg, {
            nome: "judaico",
            emojiReacao: "✡️",
            legenda,
            nomesMidia: ["judaico", "judaica", "judaísmo", "judaismo"]
        })
    }
}